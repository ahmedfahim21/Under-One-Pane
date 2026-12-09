import type { Client } from '@colyseus/core';
import { voiceSignal, type VoiceStart } from '../src/online/voice-protocol.ts';

async function iceServers(): Promise<RTCIceServer[]> {
  const { TURN_KEY_ID, TURN_KEY_API_TOKEN } = process.env;
  if (!TURN_KEY_ID && !TURN_KEY_API_TOKEN) return [{ urls: 'stun:stun.cloudflare.com:3478' }];
  if (!TURN_KEY_ID || !TURN_KEY_API_TOKEN) throw new Error('Both Cloudflare TURN variables are required');
  const response = await fetch(
    'https://rtc.live.cloudflare.com/v1/turn/keys/' + encodeURIComponent(TURN_KEY_ID) + '/credentials/generate-ice-servers',
    {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + TURN_KEY_API_TOKEN, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: 14400 }),
      signal: AbortSignal.timeout(6000),
    },
  );
  if (!response.ok) throw new Error('Cloudflare TURN responded with HTTP ' + response.status);
  const result = await response.json() as { iceServers?: RTCIceServer[] };
  if (!Array.isArray(result.iceServers) || !result.iceServers.some(server => server.credential)) {
    throw new Error('Cloudflare TURN returned no relay credentials');
  }
  return result.iceServers;
}

export function roomVoice() {
  const joined = new Map<string, Client>();
  let call = 0;
  let active = false;
  let credentials: { expires: number; request: Promise<RTCIceServer[]> } | undefined;
  function leave(client: Client) {
    if (!joined.delete(client.sessionId)) return;
    active = false;
    call++;
    for (const peer of joined.values()) peer.send('voice-stop');
  }
  return {
    leave,
    async join(client: Client) {
      if (joined.has(client.sessionId)) return;
      joined.set(client.sessionId, client);
      if (joined.size !== 2) return;
      const id = ++call;
      const peers = [...joined.values()];
      try {
        if (!credentials || credentials.expires < Date.now()) {
          credentials = { expires: Date.now() + 10 * 60_000, request: iceServers() };
        }
        const servers = await credentials.request;
        if (id !== call) return;
        active = true;
        peers.forEach((peer, i) => peer.send('voice-start', { call: id, offerer: i === 0, iceServers: servers } satisfies VoiceStart));
      } catch (error) {
        credentials = undefined;
        if (id !== call) return;
        console.error('Voice relay setup failed:', error);
        for (const peer of joined.values()) peer.send('voice-error');
        joined.clear();
      }
    },
    signal(client: Client, raw: unknown) {
      if (!active || !joined.has(client.sessionId)) return;
      const message = voiceSignal(raw);
      if (message?.call !== call) return;
      for (const peer of joined.values()) {
        if (peer.sessionId !== client.sessionId) peer.send('voice-signal', message);
      }
    },
  };
}
