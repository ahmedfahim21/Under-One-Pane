import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreLevel } from '../src/audio/feedback.ts';
import { newSession, restartChapter } from '../src/campaign/session.ts';
import bank from '../assets/audio/manifest.json' with { type: 'json' };

test('each chapter has a looping stereo score with headroom for dialogue and effects', () => {
  const tracks = bank.entries.filter((e) => e.group === 'music');
  assert.deepEqual(tracks.map((e) => e.id), ['score-bridge', 'score-cart', 'score-shutter']);
  for (const track of tracks) {
    assert.deepEqual([track.file, track.channels, track.loop, track.kind], [track.id + '.mp3', 2, true, 'loop']);
    assert.ok(track.seconds >= 48 && track.truePeak < -3 && track.lufs < -18);
  }
});

test('the score follows the action and leaves the bell puzzle to the players', () => {
  const s = newSession();
  const rest = scoreLevel(s, false);
  s.state.blowing = true;
  assert.ok(scoreLevel(s, false) > rest);
  s.state.blowing = false;
  s.state.latched = true;
  assert.ok(scoreLevel(s, false) > rest);
  const cart = restartChapter(s, 'cart');
  const stopped = scoreLevel(cart, false);
  cart.cart.speed = 4;
  assert.ok(scoreLevel(cart, false) > stopped);
  const roof = restartChapter(cart, 'shutter');
  roof.travelling = true;
  roof.passage.district.stage = 7;
  assert.ok(scoreLevel(roof, false) > 0);
  roof.passage.district.field.music.active = true;
  assert.equal(scoreLevel(roof, true), 0);
  assert.equal(scoreLevel(roof, false), 0);
  roof.travelling = false;
  assert.ok(scoreLevel(roof, false) > 0);
});
