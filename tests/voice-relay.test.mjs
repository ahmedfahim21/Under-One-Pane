import assert from 'node:assert/strict';
import test from 'node:test';
import { roomVoice } from '../server/voice.ts';

test('TURN credentials are minted for an opted-in pair and only the temporary response reaches the peers', async (t) => {
  const names = ['TURN_KEY_ID', 'TURN_KEY_API_TOKEN'];
  const previous = names.map(name => process.env[name]);
  t.after(() => names.forEach((name, index) => {
    if (previous[index] === undefined) delete process.env[name];
    else process.env[name] = previous[index];
  }));
  process.env.TURN_KEY_ID = 'example-key-id';
  process.env.TURN_KEY_API_TOKEN = 'example-server-key';
  const iceServers = [{ urls: ['turns:turn.cloudflare.com:443?transport=tcp'], username: 'temporary-user', credential: 'temporary-password' }];
  const fetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://rtc.live.cloudflare.com/v1/turn/keys/example-key-id/credentials/generate-ice-servers');
    assert.equal(options.method, 'POST');
    assert.equal(options.headers.Authorization, 'Bearer example-server-key');
    assert.deepEqual(JSON.parse(options.body), { ttl: 14400 });
    return Response.json({ iceServers }, { status: 201 });
  });
  const received = [[], []];
  const peers = received.map((messages, index) => ({
    sessionId: String(index),
    send: (type, value) => messages.push({ type, value }),
  }));
  const voice = roomVoice();
  await voice.join(peers[0]);
  assert.equal(fetch.mock.callCount(), 0);
  await voice.join(peers[1]);
  assert.equal(fetch.mock.callCount(), 1);
  assert.deepEqual(received, [[{ type: 'voice-start', value: { call: 1, offerer: true, iceServers } }],
    [{ type: 'voice-start', value: { call: 1, offerer: false, iceServers } }]]);
});
