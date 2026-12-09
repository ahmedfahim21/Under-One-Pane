import assert from 'node:assert/strict';
import test from 'node:test';
import { neutral } from '../src/core/player.ts';
import { newDistrict, stepDistrict, decks } from '../src/campaign/rooftops/traversal.ts';
import { newGrid, driveGrid, jointDistance, brakeRate } from '../src/campaign/expeditions/rail-grid.ts';
import { newDive, dive } from '../src/campaign/expeditions/diving-bell.ts';
import { newPollinator, fly, genotype } from '../src/campaign/expeditions/pollinator.ts';
import { newCarillon, playBar, eighth } from '../src/campaign/shutter/carillon.ts';

const use = { ...neutral, action: true };
const dt = 1 / 30;
test('a shared belay saves once and rescues only the falling gardener', () => {
  const e = newDistrict(),
    list = decks('bridge', 0, 0);
  for (let i = 0; i < 2; i++) {
    const p = e.people[i],
      d = decks('bridge', 0, i)[6];
    Object.assign(p, { x: d.x, y: d.y, ground: 6 });
  }
  stepDistrict(e, 'bridge', neutral, neutral, dt);
  const saved = e.saved,
    partner = structuredClone(e.people[1]);
  assert.equal(e.belay, 6);
  assert.equal(saved, 1);
  Object.assign(e.people[0], { y: -6, ground: -1, vy: -1 });
  stepDistrict(e, 'bridge', neutral, neutral, dt);
  assert.deepEqual(e.people[1], partner);
  assert.equal(e.people[0].falls, 1);
  assert.equal(e.people[0].x, list[6].x);
  assert.equal(e.saved, saved);
});
test('the diving bell supplies a physical pull and keeps the cleared inlet', () => {
  const s = newDive();
  Object.assign(s, { x: -29, y: 12, bell: -29, depth: 12 });
  dive(s, use, use, dt);
  assert.equal(s.done, 0);
  assert.equal(s.grip, 0);
  s.bell = -35;
  dive(s, use, use, dt);
  assert.equal(s.done, 1);
  assert.equal(s.grip, -1);
  assert.deepEqual([s.x, s.y], [-29, 12]);
});
test('a powered trolley stops at an insulated joint until both operators splice it', () => {
  const r = newGrid();
  driveGrid(r, use, use, dt);
  for (let i = 0; i < 300; i++) driveGrid(r, neutral, use, dt);
  assert.equal(r.edge, 0);
  assert.equal(r.tripped, true);
  assert.equal(r.spliced, false);
  const stopped = r.travel;
  for (let i = 0; i < 20; i++) driveGrid(r, neutral, use, dt);
  assert.equal(r.travel, stopped, 'a held drive cannot defeat the safety dogs');
  driveGrid(r, neutral, neutral, dt);
  assert.equal(r.tripped, false);
  while (jointDistance(r) - r.travel > 0.4) {
    const allowed = jointDistance(r) - r.travel > (r.speed * r.speed) / (2 * brakeRate) + 0.21;
    driveGrid(r, neutral, allowed ? use : neutral, dt);
  }
  for (let i = 0; i < 70; i++) driveGrid(r, neutral, neutral, dt);
  assert.equal(r.spliced, false);
  for (let i = 0; i < 14; i++) driveGrid(r, { ...use, x: -1 }, neutral, dt);
  assert.equal(r.spliced, true);
  assert.equal(r.lit, 0);
});
test('fast passes cannot sample pollen and re-crossing a donor restores its loci', () => {
  const s = newPollinator();
  Object.assign(s, { x: -24, z: -12, speed: 3 });
  fly(s, use, { ...neutral, jump: true }, 0);
  assert.equal(s.pollen, 0);
  s.speed = 0;
  for (let i = 0; i < 90 && !s.landed; i++) fly(s, neutral, { ...neutral, jump: true }, dt);
  fly(s, neutral, neutral, 0);
  fly(s, use, { ...neutral, jump: true }, 0);
  assert.equal(genotype(s.pollen), '●●○○○○');
  fly(s, neutral, neutral, 0);
  fly(s, use, { ...neutral, jump: true }, 0);
  assert.equal(s.pollen, 0);
});
test('missing a carillon note repeats exactly the current bar', () => {
  const m = newCarillon();
  Object.assign(m, { active: true, bar: 3, time: 8 * eighth - 0.18 });
  playBar(m, use, neutral, dt);
  assert.equal(m.bar, 3);
  assert.equal(m.misses, 1);
  assert.deepEqual(m.hit, [0, 0]);
  assert.deepEqual(m.strikes, [1, 0]);
});
