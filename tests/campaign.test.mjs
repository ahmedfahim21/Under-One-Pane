import assert from 'node:assert/strict';
import test from 'node:test';
import { cartObjective, newCartRun, stepCart, switches } from '../src/campaign/freight/railway.ts';
import {
  canSecure,
  footholds,
  newShutterRun,
  openingBand,
  shutterObjective,
  stepShutter,
} from '../src/campaign/shutter/footholds.ts';
import { neutral } from '../src/core/player.ts';

const press = (changes) => ({ ...neutral, ...changes });
const tool = press({ action: true });
const east = press({ x: 1 });
const jumpEast = press({ x: 1, jump: true });
const frame = 1 / 60;
function frames(update, state, count, seed = neutral, fan = neutral) {
  for (let i = 0; i < count; i++) update(state, seed, fan, frame);
}
function until(update, state, passed, seed = neutral, fan = neutral, timeout = 300) {
  for (let i = 0; i < timeout && !passed(); i++) update(state, seed, fan, frame);
  assert.ok(passed(), 'Timed out at ' + passed.toString() + ' in ' + JSON.stringify(state));
}
const within = (amount, target, slack = 0.09) => Math.abs(amount - target) <= slack;

test('the cart retries a missing bumper, then retries an incorrect lane independently', () => {
  const state = newCartRun();
  until(stepCart, state, () => state.fault === 'missing-vine', neutral, tool);
  assert.equal(state.fanAboard, true);
  assert.equal(state.seedAboard, false);
  assert.equal(state.next, 0);
  assert.deepEqual(state.planted, [false, false, false]);
  assert.equal(state.speed, 0);
  assert.equal(state.won, false);

  until(stepCart, state, () => within(state.seed.x, switches[0].x), east);
  frames(stepCart, state, 2, tool);
  assert.deepEqual(state.planted, [true, false, false]);
  until(stepCart, state, () => state.fault === 'wrong-side', neutral, tool);
  assert.equal(state.next, 0);
  assert.deepEqual(state.planted, [true, false, false]);
  assert.equal(state.won, false);
});

test('the complete cart route needs three bumpers, three correct lanes, and both aboard', () => {
  const state = newCartRun();
  frames(stepCart, state, 1, neutral, tool);
  assert.equal(state.fanAboard, true);
  // Use the marked access aisle alongside the switches. The levers themselves are solid.
  until(stepCart, state, () => state.seed.z <= -2.19, press({ z: -1 }));
  for (const [index, spot] of switches.entries()) {
    until(stepCart, state, () => within(state.seed.x, spot.x), east);
    frames(stepCart, state, 1, tool);
    assert.deepEqual(
      state.planted,
      switches.map((_, i) => i <= index),
    );
    const direction = Math.sign(spot.lane - state.z);
    until(stepCart, state, () => within(state.z, spot.lane), neutral, press({ z: direction }));
    until(stepCart, state, () => state.next > index, neutral, tool);
    assert.equal(state.fault, null);
  }
  until(stepCart, state, () => state.x >= 4.54, neutral, tool);
  frames(stepCart, state, 90, neutral, tool);
  assert.equal(state.seedAboard, false);
  assert.equal(state.won, false);
  until(stepCart, state, () => within(state.seed.x, state.x, 0.2), east);
  until(
    stepCart,
    state,
    () => Math.hypot(state.seed.x - state.x, state.seed.z - state.z) < 0.98,
    press({ z: 1 }),
  );
  frames(stepCart, state, 1, tool);
  assert.equal(state.seedAboard, true);
  assert.equal(state.won, false);
  until(stepCart, state, () => state.won, neutral, tool);
  assert.equal(state.x, 7.48);
  assert.equal(cartObjective(state)[0], 4);
});

test('the shutter can be secured and planted from normal split-screen controls', () => {
  const state = newShutterRun();
  for (const [index, target] of footholds.entries()) {
    assert.equal(state.grown, index);
    frames(stepShutter, state, 2, tool);
    assert.equal(state.grown, index + 1);
    until(stepShutter, state, () => within(state.seed.x, target.x), jumpEast);
    frames(stepShutter, state, 44);
    assert.ok(within(state.seed.y, target.y, 0.03), 'seed player landed on the grown foothold');
  }
  until(stepShutter, state, () => within(state.seed.x, 1.62), jumpEast);
  frames(stepShutter, state, 46);
  assert.ok(within(state.seed.y, 1.65, 0.03));
  frames(stepShutter, state, 1, tool);
  assert.equal(state.secured, false);
  until(stepShutter, state, () => state.opening > openingBand[1], neutral, tool);
  frames(stepShutter, state, 1, tool, tool);
  assert.equal(state.secured, false);
  until(stepShutter, state, () => canSecure(state));
  frames(stepShutter, state, 1, tool);
  assert.equal(state.secured, true);
  assert.equal(state.opening, 0);
  assert.equal(state.bracing, false);
  assert.equal(state.won, false);
  until(stepShutter, state, () => within(state.seed.x, 5, 0.08), east);
  until(stepShutter, state, () => within(state.fan.x, 5, 0.08), neutral, east);
  until(
    stepShutter,
    state,
    () => within(state.fan.z, 0.75, 0.08),
    neutral,
    press({ z: Math.sign(0.75 - state.fan.z) }),
  );
  assert.ok(within(state.fan.z, 0.75, 0.08));
  frames(stepShutter, state, 50, tool);
  assert.equal(state.planted, 0);
  assert.equal(state.won, false);
  until(stepShutter, state, () => state.won, tool, tool);
  assert.equal(state.planted, 1);
  assert.equal(shutterObjective(state)[0], 4);
});

test('Fan must stand at the crank before it can move the shutter', () => {
  const state = newShutterRun();
  frames(stepShutter, state, 30, neutral, press({ z: -1 }));
  const seedBefore = { ...state.seed };
  frames(stepShutter, state, 60, neutral, tool);
  assert.deepEqual(state.seed, seedBefore);
  assert.equal(state.opening, 0);
  assert.equal(state.bracing, false);
  assert.equal(state.secured, false);
});

import { newPassage } from '../src/campaign/workshop-state.ts';
import { stepPassage } from '../src/campaign/workshop.ts';
import { campaignPilot as pilot } from './support/campaign-pilot.mjs';

for (const chapter of ['bridge', 'cart', 'shutter']) {
  test(chapter + ' requires both players through every checkpoint and its finale', () => {
    const s = newPassage(chapter);
    let checkpoints = 0;
    for (let i = 0; i < 30 * 900 && !s.won; i++) {
      const previous = s.checkpoint;
      stepPassage(s, ...pilot(s), 1 / 30);
      checkpoints += s.checkpoint - previous;
    }
    assert.equal(s.won, true, JSON.stringify(s).slice(-500));
    assert.equal(s.finale, true);
    assert.equal(checkpoints, chapter === 'bridge' ? 4 : 3);
    assert.equal(s.district.stage, 8);
    assert.ok(s.time >= 600 && s.time <= 900, 'Known-route duration was ' + s.time);
    console.log(chapter + ' campaign workshops, platforms and fieldwork: ' + s.time.toFixed(1) + 's');
    for (const absent of [0, 1]) {
      const solo = newPassage(chapter);
      for (let i = 0; i < 5000; i++) {
        const inputs = pilot(solo);
        inputs[absent] = neutral;
        stepPassage(solo, ...inputs, 1 / 30);
      }
      assert.equal(solo.checkpoint, 0);
      assert.equal(solo.won, false);
    }
  });
}
test('letting go above an unbraked wagon returns only the loose crate', () => {
  const s = newPassage('cart');
  s.district.stage = 2;
  Object.assign(s, { loaded: 1, held: true, height: 1.2, trolley: s.cart });
  stepPassage(s, tool, neutral, frame);
  assert.deepEqual([s.faults, s.drop, s.loaded, s.held, s.won], [1, 0.95, 1, false, false]);
});
test('overpressure vents both tanks and preserves a completed sash', () => {
  const s = newPassage('shutter');
  s.district.stage = 2;
  Object.assign(s, { checkpoint: 1, left: 0.5, right: 0.4, pressure: 0.95 });
  stepPassage(s, neutral, tool, frame);
  assert.equal(s.checkpoint, 1);
  assert.equal(s.vent, 1.05);
  assert.equal(s.flow, 0);
  assert.equal(s.faults, 1);
  assert.ok(s.left < 0.5 && s.right < 0.4);
});

import { packingBench, pack, separator, winnow } from '../src/campaign/bridge/seed-house.ts';
import { descent, descend } from '../src/campaign/freight/incline.ts';
import { glazing, seal } from '../src/campaign/shutter/glazing.ts';
test('seed sieves require the air lock and cannot crush a smaller sieve', () => {
  const p = packingBench();
  Object.assign(p, { racks: [[4, 3], [1], []], x: 0, height: 0.96, carrying: 2 });
  const before = structuredClone(p);
  assert.equal(pack(p, tool, neutral, true, 0), 'working');
  assert.deepEqual(p.racks, before.racks);
  assert.equal(pack(p, tool, tool, true, 0), 'retry');
  assert.deepEqual({ ...p, note: '' }, before);
  p.x = 2.75;
  p.height = 0.66;
  assert.equal(pack(p, tool, tool, true, 0), 'saved');
  assert.deepEqual(
    { ...p },
    { ...before, x: 2.75, height: 0.66, carrying: 0, moves: 1, racks: [[4, 3], [1], [2]], note: '' },
  );
});
test('the second winnowing sample needs the opposite wind', () => {
  const w = separator();
  Object.assign(w, { round: 1, chute: 0.7 });
  for (const direction of [1, -1]) {
    const sample = { ...w };
    let result;
    for (let i = 0; i < 90; i++) {
      result = winnow(sample, neutral, press({ action: true, x: direction }), i === 0, 1 / 30);
      if (result !== 'working') break;
    }
    assert.equal(result, direction === 1 ? 'retry' : 'saved');
    assert.equal(sample.round, direction === 1 ? 1 : 2);
  }
});
test('an unbalanced downhill wagon trips the safety dogs and keeps the last siding', () => {
  const r = descent();
  Object.assign(r, { distance: 40, speed: 4.5, weight: -0.8 });
  assert.equal(descend(r, neutral, neutral, 1 / 30), 'retry');
  assert.deepEqual(r, {
    distance: 24,
    speed: 0,
    heat: 0.15,
    coolant: 1,
    weight: 0,
    brake: false,
    stopped: false,
  });
});
test('both resin and moving air must meet at the visible start of the crack', () => {
  const g = glazing();
  g.x = 0.16;
  g.y = 2.75;
  const before = { ...g };
  for (const [a, b] of [
    [tool, neutral],
    [neutral, tool],
  ]) {
    assert.equal(seal(g, a, b, 1 / 30), 'working');
    assert.deepEqual(g, before);
  }
  seal(g, tool, tool, 1 / 30);
  assert.ok(g.bead > 0);
  assert.equal(g.joined, true);
  assert.deepEqual({ ...g, joined: false, bead: 0 }, before);
});
