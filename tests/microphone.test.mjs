import assert from 'node:assert/strict';
import test from 'node:test';
import { setImmediate as settled } from 'node:timers/promises';
import { voiceChat } from '../src/online/voice.ts';

test('consent precedes capture, and a grant arriving after the partner leaves releases its track', async () => {
  class Control extends EventTarget {
    open = false;
    showModal() { this.open = true; }
    close(value) { this.open = false; this.returnValue = value; this.dispatchEvent(new Event('close')); }
  }
  const elements = new Map();
  const el = id => { if (!elements.has(id)) elements.set(id, new Control()); return elements.get(id); };
  let requests = 0, release;
  const browser = Object.assign(new EventTarget(), { isSecureContext: true, RTCPeerConnection: class {} });
  const env = {
    window: browser, document: { getElementById: el },
    navigator: { mediaDevices: { getUserMedia() { requests++; return new Promise(done => { release = done; }); } } },
  };
  const previous = new Map();
  for (const [name, value] of Object.entries(env)) {
    previous.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { configurable: true, value });
  }
  try {
    const events = [];
    const room = { onMessage() {}, onReconnect() {}, onDrop() {}, send(name) { events.push(name); } };
    const voice = voiceChat(), consent = el('voice-consent'), join = el('voice-join');
    voice.attach(room);
    join.onclick();
    assert.equal(consent.open, false);
    voice.partner(true);
    join.onclick();
    assert.equal(consent.open, true);
    consent.close('off');
    assert.equal(requests, 0);
    join.onclick();
    consent.close('on');
    assert.equal(requests, 1);
    const track = { enabled: true, stopped: false, stop() { this.stopped = true; } };
    const stream = { getTracks: () => [track], getAudioTracks: () => [track] };
    voice.partner(false);
    release(stream);
    await settled();
    assert.equal(track.stopped, true);
    assert.deepEqual(events, []);
    voice.partner(true);
    assert.equal(requests, 1);
    join.onclick();
    consent.close('on');
    track.stopped = false;
    release(stream);
    await settled();
    assert.equal(requests, 2);
    assert.deepEqual(events, ['voice-join']);
    el('voice-mute').onclick();
    assert.equal(track.enabled, false);
    assert.equal(track.stopped, false);
    browser.dispatchEvent(new Event('pagehide'));
    assert.equal(track.stopped, true);
    assert.deepEqual(events, ['voice-join', 'voice-leave']);
    voice.detach();
  } finally {
    for (const [name, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  }
});
