export type VoiceSignal =
  | { kind: 'offer' | 'answer'; sdp: string }
  | { kind: 'candidate'; candidate: string; sdpMid: string | null; sdpMLineIndex: number | null };

export type VoiceStart = { call: number; offerer: boolean; iceServers: RTCIceServer[] };

export function voiceSignal(raw: unknown): { call: number; signal: VoiceSignal } | undefined {
  if (!raw || typeof raw !== 'object' || !('call' in raw) || !('signal' in raw)) return;
  if (typeof raw.call !== 'number' || !Number.isSafeInteger(raw.call)) return;
  const signal = raw.signal as Partial<VoiceSignal> | null;
  if (!signal || typeof signal !== 'object') return;
  if ((signal.kind === 'offer' || signal.kind === 'answer') && typeof signal.sdp === 'string' &&
      signal.sdp.length <= 6000 && signal.sdp.startsWith('v=0')) {
    return { call: raw.call, signal: { kind: signal.kind, sdp: signal.sdp } };
  }
  if (signal.kind === 'candidate' && typeof signal.candidate === 'string' &&
      signal.candidate.length <= 1000 && signal.candidate.startsWith('candidate:') &&
      (signal.sdpMid === null || (typeof signal.sdpMid === 'string' && signal.sdpMid.length <= 20)) &&
      (signal.sdpMLineIndex === null || signal.sdpMLineIndex === 0)) {
    return { call: raw.call, signal: {
      kind: 'candidate', candidate: signal.candidate, sdpMid: signal.sdpMid, sdpMLineIndex: signal.sdpMLineIndex,
    } };
  }
}
