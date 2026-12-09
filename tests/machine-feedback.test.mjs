import assert from 'node:assert/strict';
import test from 'node:test';
import { newSession, restartChapter } from '../src/campaign/session.ts';
import { mechanismSounds } from '../src/audio/mechanisms.ts';
import { brakeTravel, seatAge } from '../src/render/mechanical-motion.ts';

test('rail feedback separates Ivo’s switch and splice from Nell’s rolling brake and safety stop', () => {
  const s = restartChapter(newSession(), 'cart');
  s.travelling = true;
  s.passage.district.stage = 7;
  const rail = s.passage.district.field.rail;
  const sounds = mechanismSounds();
  const ids = () => sounds(s, false).map(({ id, side }) => [id, side]);
  assert.deepEqual(ids(), []);
  rail.choice = 1;
  assert.deepEqual(ids(), [['rail-points-lock', 0]]);
  Object.assign(rail, { edge: 0, speed: 2 });
  assert.deepEqual(ids(), []);
  rail.speed = 1.85;
  assert.deepEqual(ids(), [['mech-cart-brake', 1]]);
  assert.deepEqual(ids(), []);
  rail.speed = 1.62;
  assert.deepEqual(ids(), []);
  Object.assign(rail, { tripped: true, speed: 0 });
  assert.deepEqual(ids(), [['rail-safety-dogs', 1]]);
  assert.deepEqual(ids(), []);
  rail.tripped = false;
  rail.spliced = true;
  assert.deepEqual(ids(), [['elec-splice', 0]]);
  Object.assign(rail, { edge: -1, node: 1, choice: 0 });
  assert.deepEqual(ids(), []);
  Object.assign(rail, { edge: 0, spliced: true });
  assert.deepEqual(ids(), []);
});

test('the shutter answers Nell’s crank and Ivo’s latch exactly once and a resumed latch is quiet', () => {
  const s = restartChapter(newSession(), 'shutter');
  const sounds = mechanismSounds();
  const ids = (tracker = sounds, film = false) => tracker(s, film).map(({ id, side }) => [id, side]);
  assert.deepEqual(ids(), []);
  s.shutter.bracing = true;
  assert.deepEqual(ids(), [['mech-crank', 1]]);
  assert.deepEqual(ids(), []);
  Object.assign(s.shutter, { secured: true, bracing: false });
  s.travelling = true;
  assert.deepEqual(ids(sounds, true), [['shutter-latch-seat', 0]]);
  assert.deepEqual(ids(sounds, true), []);
  assert.deepEqual(ids(mechanismSounds(), true), []);
  s.passage.district.stage = 5;
  assert.deepEqual(ids(), []);
  s.passage.district.room.iris.done++;
  assert.deepEqual(ids(), [['shutter-latch-seat', 0]]);
  assert.deepEqual(ids(), []);
});

test('mechanical poses settle after a release and checkpoints skip the seating swing', () => {
  const brake = brakeTravel();
  assert.equal(brake(2, 1 / 60), 0);
  const first = brake(1.9, 1 / 60);
  assert.ok(first > 0 && first < 0.5);
  const next = brake(1.8, 1 / 60);
  assert.ok(next > first);
  assert.ok(brake(2, 1 / 60) < next);
  const seated = seatAge();
  assert.equal(seated(true, 1 / 60), Infinity);
  assert.equal(seated(false, 1 / 60), Infinity);
  assert.equal(seated(true, 1 / 60), 0);
  assert.equal(seated(true, 1 / 60), 1 / 60);
});
