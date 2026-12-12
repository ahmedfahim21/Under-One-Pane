import test from 'node:test';
import assert from 'node:assert/strict';
import { canLift, landmarks, near, newPuzzle, objective, step, vineCenter, vinePoint } from '../src/campaign/bridge/crossing.ts';
import { neutral } from '../src/core/player.ts';

const control = (updates) => ({ ...neutral, ...updates });
const use = control({ action: true });
const east = control({ x: 1 });
function hold(state, frames, seed = neutral, fan = neutral) {
  for (let i = 0; i < frames; i++) step(state, seed, fan, 1 / 60);
}

function lowerBridge() {
  const state = newPuzzle();
  state.seed.x = landmarks.seed.x;
  state.seed.z = landmarks.seed.z + 0.72;
  state.fan.x = landmarks.fan.x;
  state.fan.z = landmarks.fan.z;
  hold(state, 55, use);
  hold(state, 80, neutral, use);
  return state;
}

test('growth requires the seed player at the planting bed', () => {
  const state = newPuzzle();
  hold(state, 90, use, use);
  assert.equal(state.growth, 0);
  assert.equal(state.bend, 0);
  assert.equal(state.latched, false);
  assert.equal(state.won, false);
  assert.equal(objective(state)[0], 1);
  state.seed.x = landmarks.seed.x;
  state.seed.z = landmarks.seed.z + 0.72;
  hold(state, 55, use);
  assert.equal(state.growth, 1);
  assert.equal(state.bend, 0);
  assert.equal(vinePoint(state, 1).x, -2.55);
  assert.equal(objective(state)[0], 2);
});

test('fan must hold on its station or the unlatched bridge springs back', () => {
  const state = lowerBridge();
  assert.equal(state.growth, 1);
  assert.equal(state.bend, 1);
  assert.equal(state.blowing, true);
  assert.ok(vinePoint(state, 1).x > 2.5);
  const planted = { x: state.fan.x, z: state.fan.z };
  hold(state, 15, neutral, control({ x: 1, action: true, jump: true }));
  assert.deepEqual({ x: state.fan.x, z: state.fan.z }, planted);
  assert.equal(state.fan.y, 0);
  assert.equal(state.fan.moving, false);
  hold(state, 75);
  assert.equal(state.bend, 0);
  assert.equal(state.blowing, false);
  assert.equal(state.growth, 1);
  assert.equal(state.latched, false);
});

test('both players must cross and only Seed can latch the held vine', () => {
  const state = lowerBridge();
  state.seed.z = 0;
  hold(state, 114, east, use);
  assert.ok(near(state.seed, landmarks.latch, 0.72));
  assert.equal(state.seed.rescues, 0);
  assert.equal(state.latched, false);
  hold(state, 3, use, use);
  assert.equal(state.latched, true);
  assert.equal(state.won, false);
  assert.equal(state.bend, 1);
  assert.equal(state.blowing, false);
  assert.equal(objective(state)[0], 3);
  hold(state, 40, east);
  assert.ok(near(state.seed, landmarks.finish, 1.13));
  assert.equal(state.won, false);
  hold(state, 22, neutral, control({ z: -1 }));
  hold(state, 167, neutral, east);
  assert.equal(state.fan.rescues, 0);
  assert.equal(state.won, true);
  assert.equal(objective(state)[0], 4);
  assert.deepEqual(newPuzzle(), newPuzzle());
  assert.equal(newPuzzle().latched, false);
});

test('an unsupported crossing rescues the player and preserves grown vine', () => {
  const state = lowerBridge();
  state.seed.z = 0;
  hold(state, 66, east, use);
  assert.ok(Math.abs(state.seed.x) < 2.5);
  hold(state, 90);
  assert.equal(state.seed.rescues, 1);
  assert.equal(state.growth, 1);
  assert.equal(state.bend, 0);
  assert.equal(state.seed.y, 0);
  assert.equal(state.latched, false);
  assert.equal(state.won, false);
});

test('a second jump requires a fresh press and resets on landing', () => {
  const s = newPuzzle(),
    jump = control({ jump: true });
  hold(s, 1, jump);
  hold(s, 8, jump);
  const launch = s.seed.velocity;
  hold(s, 1);
  hold(s, 1, jump);
  assert.ok(s.seed.velocity > launch);
  assert.equal(s.seed.airJumpUsed, true);
  hold(s, 5);
  const before = s.seed.velocity;
  hold(s, 1, jump);
  assert.ok(s.seed.velocity < before);
  hold(s, 100);
  assert.equal(s.seed.airJumpUsed, false);
  assert.equal(s.seed.y, 0);
});

test('Nell catches a slip on either side, clears the stem and settles Ivo back onto it', () => {
  for (const hz of [20, 30, 60, 120]) for (const side of [-1, 1]) {
    const s = lowerBridge();
    s.seed.z = 0;
    hold(s, 66, east, use);
    assert.equal(canLift(s), false);
    const walking = control({ z: side });
    for (let i = 0; i < hz && s.seed.y > -0.72; i++) step(s, walking, use, 1 / hz);
    assert.ok(s.seed.y < -0.7 && canLift(s));
    const before = { ...s.seed };
    step(s, neutral, control({ action: true, jump: true }), 1 / hz);
    assert.ok(s.lifting && s.seed.velocity > 0);
    assert.equal(s.seed.z, before.z);
    assert.equal(canLift(s), false);
    for (let i = 0; i < hz * 2; i++) step(s, neutral, use, 1 / hz);
    assert.ok(!s.lifting && !s.latched && s.blowing);
    assert.equal(s.seed.velocity, 0);
    assert.ok(s.seed.y > 0.1 && s.seed.y < 0.27);
    assert.ok(Math.abs(s.seed.z - vineCenter(s.seed.x)) < 0.06);
    assert.equal(s.seed.rescues, 0);
    assert.equal(s.fan.y, 0);
  }
});

test('the fan cannot launch a centred player, auto-repeat, or rescue from outside the span', () => {
  const s = lowerBridge(), catchKey = control({ action: true, jump: true });
  Object.assign(s.seed, { x: 0, y: 0.21, z: 0 });
  step(s, neutral, catchKey, 1 / 60);
  assert.equal(s.lifting, false);
  Object.assign(s.seed, { y: -0.25, z: 1 });
  step(s, neutral, catchKey, 1 / 60);
  assert.equal(s.lifting, false);
  assert.ok(s.seed.velocity < 0);
  for (const patch of [{ x: 3 }, { y: -3 }, { velocity: 1 }])
    assert.equal(canLift({ ...s, seed: { ...s.seed, ...patch } }), false);
  step(s, neutral, neutral, 1 / 60);
  step(s, neutral, control({ jump: true }), 1 / 60);
  assert.equal(s.lifting, false);
});

test('a gardener falling below the tool platform cannot operate the planter or fan', () => {
  const state = newPuzzle();
  Object.assign(state.seed, landmarks.seed, { y: -0.8 });
  step(state, use, neutral, 1 / 60);
  assert.equal(state.growth, 0);
  state.growth = 1;
  Object.assign(state.fan, landmarks.fan, { y: -0.8 });
  step(state, neutral, use, 1 / 60);
  assert.equal(state.blowing, false);
  assert.equal(state.bend, 0);
});

test('both panes and the sound cue follow the actual catch window', async () => {
  const { newSession } = await import('../src/campaign/session.ts');
  const { mechanismSounds } = await import('../src/audio/mechanisms.ts');
  const { bridgeHints } = await import('../src/ui/hud.ts');
  const { readings } = await import('../src/ui/instruments.ts');
  const session = newSession(), sound = mechanismSounds();
  const s = session.state = lowerBridge();
  Object.assign(s.seed, { x: 0, z: 0.91, y: -0.3, velocity: -2 });
  assert.equal(readings(session)[0].warn, true);
  assert.equal(readings(session)[1].value, 'Catch Ivo');
  assert.match(bridgeHints(s)[1], /Tap L \/ A/);
  assert.deepEqual(sound(session, false), []);
  step(s, neutral, control({ action: true, jump: true }), 1 / 60);
  assert.equal(readings(session)[0].value, 'Riding the gust');
  assert.equal(readings(session)[1].value, 'Lifting Ivo');
  assert.deepEqual(sound(session, false), [{ id: 'dash', side: 1, gain: 0.85 }]);
  assert.deepEqual(sound(session, false), []);
  hold(s, 90, neutral, use);
  assert.equal(readings(session)[0].value, 'Centred');
  assert.equal(readings(session)[1].warn, false);
  assert.deepEqual(sound(session, false), []);
});

test('a level vine still needs an active fan when Ivo locks the catch', () => {
  const s = lowerBridge();
  Object.assign(s.seed, { x: 3.48, z: 0.11 });
  step(s, use, neutral, 1 / 60);
  assert.ok(s.bend > 0.98 && !s.latched);
  step(s, use, use, 1 / 60);
  assert.ok(s.latched);
});
