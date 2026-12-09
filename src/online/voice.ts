import type { Room } from '@colyseus/sdk';
import { get } from '../ui/elements.ts';
import type { VoiceSignal, VoiceStart } from './voice-protocol.ts';

export function voiceChat() {
  const panel = get('voice-controls');
  const join = get<HTMLButtonElement>('voice-join');
  const mute = get<HTMLButtonElement>('voice-mute');
  const listen = get<HTMLButtonElement>('voice-listen');
  const audio = get<HTMLAudioElement>('voice-audio');
  const status = get('voice-status');
  const available = window.isSecureContext && !!navigator.mediaDevices?.getUserMedia && !!window.RTCPeerConnection;
  let room: Room | undefined;
  let microphone: MediaStream | undefined;
  let connected = false, partnerPresent = false;
  const consent = get<HTMLDialogElement>('voice-consent');
  let muted = false;
  let opening = false;
  let generation = 0;
  let connection: { call: number; pc: RTCPeerConnection; pending: RTCIceCandidateInit[]; queue: Promise<void> } | undefined;

  function refresh() {
    panel.hidden = !room;
    join.disabled = opening || !available || !connected || !partnerPresent;
    join.textContent = opening ? 'Opening microphone…' : microphone ? 'Leave voice' : 'Join voice';
    mute.hidden = !microphone;
    mute.textContent = muted ? 'Unmute mic' : 'Mute mic';
  }
  function closePeer() {
    const previous = connection;
    connection = undefined;
    previous?.pc.close();
    audio.srcObject = null;
    listen.hidden = true;
  }
  function stop(line: string, notify = false) {
    generation++;
    if (consent.open) consent.close('off');
    opening = false;
    if (notify && microphone) room?.send('voice-leave');
    closePeer();
    microphone?.getTracks().forEach(track => track.stop());
    microphone = undefined;
    muted = false;
    status.textContent = line;
    refresh();
  }
  function fail(error: unknown) {
    console.warn('Room voice connection failed:', error);
    stop('Voice could not connect. Join voice to try again.', true);
  }
  async function playAudio() {
    try {
      await audio.play();
      listen.hidden = true;
    } catch (error) {
      if (audio.srcObject) {
        console.info('Voice playback needs a user action:', error);
        listen.hidden = false;
      }
    }
  }

  function attach(current: Room) {
    room = current;
    connected = true;
    partnerPresent = false;
    status.textContent = available ? 'Voice is optional. Your mic is off.' : 'Voice requires microphone support and HTTPS or localhost.';
    refresh();
    current.onMessage('voice-start', async (start: VoiceStart) => {
      if (room !== current || !microphone) return;
      closePeer();
      try {
        const pc = new RTCPeerConnection({ iceServers: start.iceServers });
        const call = start.call;
        connection = { call, pc, pending: [], queue: Promise.resolve() };
        const send = (signal: VoiceSignal) => {
          if (connection?.pc === pc) current.send('voice-signal', { call, signal });
        };
        pc.onicecandidate = ({ candidate }) => {
          if (candidate?.candidate) send({
            kind: 'candidate', candidate: candidate.candidate, sdpMid: candidate.sdpMid, sdpMLineIndex: candidate.sdpMLineIndex,
          });
        };
        pc.ontrack = ({ track }) => {
          if (connection?.pc !== pc) return;
          audio.srcObject = new MediaStream([track]);
          void playAudio();
        };
        pc.onconnectionstatechange = () => {
          if (connection?.pc !== pc) return;
          if (pc.connectionState === 'connected') status.textContent = 'Voice connected';
          if (pc.connectionState === 'disconnected') status.textContent = 'Voice interrupted…';
          if (pc.connectionState === 'failed') fail('ICE connection failed');
        };
        for (const track of microphone.getAudioTracks()) pc.addTrack(track, microphone);
        status.textContent = 'Connecting voice…';
        if (start.offerer) {
          await pc.setLocalDescription(await pc.createOffer());
          if (pc.localDescription) send({ kind: 'offer', sdp: pc.localDescription.sdp });
        }
      } catch (error) {
        if (connection?.call === start.call || (!connection && microphone)) fail(error);
      }
    });
    current.onMessage('voice-signal', (message: { call: number; signal: VoiceSignal }) => {
      const active = connection;
      if (room !== current || active?.call !== message.call) return;
      active.queue = active.queue.then(async () => {
        if (connection !== active) return;
        const { pc, pending } = active;
        const signal = message.signal;
        if (signal.kind === 'candidate') {
          if (pc.remoteDescription) await pc.addIceCandidate(signal);
          else if (pending.length < 64) pending.push(signal);
        } else {
          await pc.setRemoteDescription({ type: signal.kind, sdp: signal.sdp });
          for (const candidate of pending.splice(0)) await pc.addIceCandidate(candidate);
          if (signal.kind === 'offer') {
            await pc.setLocalDescription(await pc.createAnswer());
            if (connection === active && pc.localDescription) {
              current.send('voice-signal', { call: active.call, signal: { kind: 'answer', sdp: pc.localDescription.sdp } });
            }
          }
        }
      }).catch(error => { if (connection === active) fail(error); });
    });
    current.onMessage('voice-stop', () => {
      if (room === current && microphone) {
        closePeer();
        status.textContent = 'Waiting for your partner to join voice.';
      }
    });
    current.onMessage('voice-error', () => {
      if (room === current) stop('Voice relay unavailable. Join voice to try again.');
    });
    current.onDrop(() => {
      if (room !== current) return;
      connected = false;
      stop('Join voice again after reconnecting.');
    });
    current.onReconnect(() => {
      if (room !== current) return;
      connected = true;
      refresh();
    });
  }

  join.onclick = () => {
    if (!room || !available || !connected || !partnerPresent || opening) return;
    if (microphone) {
      stop('Voice off.', true);
      return;
    }
    consent.returnValue = 'off';
    consent.showModal();
  };
  consent.addEventListener('close', () => {
    if (consent.returnValue === 'on') void enableMicrophone();
  });
  async function enableMicrophone() {
    if (!room || !connected || !partnerPresent || opening || microphone) return;
    const ticket = ++generation;
    const current = room;
    opening = true;
    refresh();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      if (ticket !== generation || current !== room) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      microphone = stream;
      for (const track of stream.getAudioTracks()) {
        track.onended = () => { if (microphone === stream) stop('Microphone disconnected.', true); };
      }
      current.send('voice-join');
      status.textContent = 'Waiting for your partner to join voice.';
    } catch (error) {
      if (ticket === generation) {
        console.info('Microphone unavailable:', error);
        status.textContent = 'Microphone unavailable. Check your browser permissions and try again.';
      }
    } finally {
      if (ticket === generation) {
        opening = false;
        refresh();
      }
    }
  }
  mute.onclick = () => {
    if (!microphone) return;
    muted = !muted;
    for (const track of microphone.getAudioTracks()) track.enabled = !muted;
    status.textContent = muted ? 'Microphone muted.' : connection?.pc.connectionState === 'connected' ? 'Voice connected' : 'Waiting for your partner to join voice.';
    refresh();
  };
  window.addEventListener('pagehide', () => { if (room) stop('Voice off.', true); });
  listen.onclick = () => void playAudio();
  return {
    attach,
    partner(present: boolean) {
      if (partnerPresent === present) return;
      partnerPresent = present;
      if (!present) stop('Voice off. Join again when your partner returns.', true);
      else refresh();
    },
    detach() { room = undefined; partnerPresent = false; stop(''); },
  };
}
