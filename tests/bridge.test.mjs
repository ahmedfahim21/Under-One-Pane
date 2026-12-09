import test from 'node:test';
import assert from 'node:assert/strict';
import { landmarks, near, newPuzzle, objective, step, vinePoint } from '../src/campaign/bridge/crossing.ts';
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
