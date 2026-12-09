import assert from 'node:assert/strict';
import test from 'node:test';
import { neutral } from '../src/core/player.ts';
import { newDistrict, stepDistrict, work, decks } from '../src/campaign/rooftops/traversal.ts';
import { roomTotals, newMachineRoom, roomStation } from '../src/campaign/rooftops/machine-room.ts';
import { forge, rideLift, shunt, landings } from '../src/campaign/rooftops/freight-machines.ts';
import { pump, soundBells, crossIris, echoScores } from '../src/campaign/rooftops/storm-machines.ts';
import { restartChapter, newSession, controlMode } from '../src/campaign/session.ts';
import { checkpointStore } from '../src/persistence/checkpoints.ts';
import { mechanismSounds } from '../src/audio/mechanisms.ts';
import { machinePilot } from './support/machine-pilot.mjs';
import { readFileSync } from 'node:fs';

const dt = 1 / 30,
  tool = { ...neutral, action: true },
  jump = { ...neutral, jump: true };
const rooms = [
  ['bridge', 1],
  ['bridge', 5],
  ['cart', 1],
  ['cart', 3],
  ['cart', 5],
  ['shutter', 1],
  ['shutter', 3],
  ['shutter', 5],
];
const manifest = JSON.parse(readFileSync(new URL('../assets/audio/manifest.json', import.meta.url)));
const soundGroups = new Set(manifest.entries.map((e) => e.variantOf || e.id));

for (const [chapter, stage] of rooms) {
  const k = work(chapter, stage).kind;
  test(
    k + ' requires both inputs, checkpoints its milestones and resumes the exact working mechanism',
    () => {
      const session = restartChapter(newSession(), chapter);
      session.travelling = true;
      const d = session.passage.district;
      d.stage = stage;
      for (const seat of [0, 1]) {
        assert.equal(controlMode(session, seat), 'apparatus');
        assert.deepEqual(decks(chapter, stage, seat), [
          { district: chapter, x: 0, y: 0, w: 1.85, kind: '.', belay: true },
        ]);
        const isolated = structuredClone(d);
        for (let i = 0; i < 1700; i++) {
          const inputs = machinePilot(isolated.room, k);
          inputs[seat] = neutral;
          stepDistrict(isolated, chapter, ...inputs, dt);
        }
        assert.ok(isolated.room[k].done < roomTotals[k]);
        assert.equal(isolated.stage, stage);
      }
      let stored = '',
        restore;
      const checkpoints = checkpointStore(
        () => session,
        () => ({
          getItem: () => stored,
          setItem: (_, v) => {
            stored = v;
          },
          removeItem: () => {
            stored = '';
          },
        }),
      );
      const otherRooms = structuredClone(d.room);
      delete otherRooms[k];
      const emitted = new Set(),
        fx = mechanismSounds();
      for (let i = 0; i < 4000 && !d.releaseIn; i++) {
        const inputs = machinePilot(d.room, k),
          before = d.room[k].done,
          saved = d.saved;
        stepDistrict(d, chapter, ...inputs, dt);
        for (const { id } of fx(session, false)) {
          assert.ok(soundGroups.has(id), id);
          emitted.add(id);
        }
        const result = roomStation(d.room, k);
        assert.equal(result.tips.length, 2);
        assert.ok(result.meters.every((m) => Number.isFinite(m.level) && m.name.length && m.value.length));
        if (restore) {
          stepDistrict(restore, chapter, ...inputs, dt);
          assert.deepEqual(restore, d);
        }
        if (d.room[k].done > before) {
          assert.equal(d.saved, saved + 1);
          assert.equal(d.moves, d.room[k].done);
          checkpoints.saveCheckpoint();
          const read = checkpoints.readCheckpoint();
          assert.deepEqual(read, session);
          restore = read.passage.district;
        }
      }
      assert.ok(emitted.size > 0);
      assert.equal(d.room[k].done, roomTotals[k]);
      assert.equal(d.errors, 0);
      assert.ok(d.releaseIn > 0);
      const untouched = structuredClone(d.room);
      delete untouched[k];
      assert.deepEqual(untouched, otherRooms);
    },
  );
}

test('a late switch cannot move the wheels between tracks; a short stop can still pull forward', () => {
  const s = newMachineRoom().points;
  Object.assign(s, { locked: 0, lever: -1, distance: 2.01, speed: 0.5 });
  shunt(s, neutral, neutral, dt);
  for (let i = 0; i < 45; i++) shunt(s, { ...tool, x: 1 }, tool, dt);
  assert.equal(s.branch, 0);
  assert.equal(s.done, 0);
  assert.equal(s.faults, 0);
  s.distance = 7.38;
  shunt(s, neutral, tool, dt);
  assert.equal(s.faults, 1);
  assert.equal(s.distance, 7.38);
  assert.equal(s.branch, 0);
  const berth = s.distance;
  shunt(s, neutral, neutral, dt);
  assert.ok(s.distance < berth && s.distance >= berth - 3.5 * dt - 1e-8);
  for (let i = 0; i < 100 && s.reset; i++) shunt(s, neutral, neutral, dt);
  assert.deepEqual([s.distance, s.branch, s.reset, s.done], [0, -1, 0, 0]);
});

test('the cage safety line returns a missed jump without collecting a pin', () => {
  const s = newMachineRoom().gears;
  s.done = 1;
  rideLift(s, { ...jump, x: 1 }, neutral, dt);
  assert.ok(s.endY <= s.startY + 0.45);
  for (let i = 0; i < 21; i++) rideLift(s, neutral, neutral, dt);
  assert.ok(s.rescue > 0);
  assert.deepEqual([s.done, s.pulled, s.shore, s.faults], [1, false, 0, 1]);
  for (let i = 0; i < 180 && s.rescue; i++) rideLift(s, neutral, neutral, dt);
  assert.equal(s.rescue, 0);
  s.height = landings[1].y;
  rideLift(s, { ...jump, x: 1 }, neutral, dt);
  for (let i = 0; i < 21; i++) rideLift(s, neutral, neutral, dt);
  assert.equal(s.shore, 1);
  assert.equal(s.pulled, false);
});
test('the forge rejects cold steel and a misplaced hot strike and keeps every seated rivet', () => {
  const s = newMachineRoom().coupler;
  s.head = -0.8;
  forge(s, neutral, tool, dt);
  assert.equal(s.faults, 1);
  assert.equal(s.rivet, 0);
  Object.assign(s, { heat: 0.56, held: false, blow: 0 });
  forge(s, neutral, tool, dt);
  assert.equal(s.rivet, 1);
  assert.ok(s.heat < 0.45);
  Object.assign(s, { heat: 0.56, held: false, blow: 0 });
  forge(s, neutral, tool, dt);
  assert.deepEqual([s.faults, s.rivet, s.done], [2, 1, 0]);
});
test('a closed manifold stores one measure; overflow protects the existing blend', () => {
  const s = newMachineRoom().locks;
  for (let i = 0; i < 35; i++) pump(s, { ...neutral, x: -1 }, neutral, dt);
  assert.deepEqual(s.levels, [
    [0, 0],
    [0, 0],
    [0, 0],
  ]);
  assert.equal(s.charge, 0);
  pump(s, neutral, tool, dt);
  assert.deepEqual(s.levels, [
    [0, 0],
    [1, 0],
    [0, 0],
  ]);
  Object.assign(s, { flow: 0, charge: 0 });
  pump(s, neutral, tool, dt);
  assert.equal(s.faults, 1);
  assert.deepEqual(s.levels, [
    [0, 0],
    [1, 0],
    [0, 0],
  ]);
});
test('holding the felt early cannot catch an echo; only the current phrase repeats', () => {
  const s = newMachineRoom().bells;
  Object.assign(s, { done: 1, note: 1, hammer: echoScores[1][1], damper: 0 });
  soundBells(s, tool, tool, dt);
  for (let i = 0; i < 50; i++) soundBells(s, neutral, tool, dt);
  assert.deepEqual([s.done, s.note, s.faults], [1, 0, 1]);
  const r = newMachineRoom();
  r.bells.done = 3;
  const station = roomStation(r, 'bells');
  assert.match(station.meters[0].name, /Return/);
  assert.match(station.meters[1].name, /Score/);
});
test('a lantern that moves during the jump loses only the current flight', () => {
  const s = newMachineRoom().iris;
  Object.assign(s, { done: 1, row: 1, lane: 2, beam: 3 });
  crossIris(s, { ...jump, x: 1 }, tool, dt);
  assert.ok(s.air > 0);
  for (let i = 0; i < 21; i++) crossIris(s, neutral, { ...neutral, x: -1 }, dt);
  assert.deepEqual([s.done, s.row, s.lane, s.faults], [1, 0, 1, 1]);
});
test('older gallery checkpoints enter the replacement machine with earlier workshop progress intact', () => {
  for (const [chapter, stage] of rooms) {
    const session = restartChapter(newSession(), chapter);
    session.travelling = true;
    session.passage.district.stage = stage;
    session.passage.checkpoint = 2;
    session.passage.district.state = [3, 1, 4];
    session.passage.district.saved = 7;
    delete session.passage.district.room;
    delete session.passage.district.retryHint;
    const expected = structuredClone(session);
    Object.assign(expected.passage.district, { room: newMachineRoom(), retryHint: 0, state: [] });
    const read = checkpointStore(
      () => session,
      () => ({ getItem: () => JSON.stringify(session) }),
    ).readCheckpoint();
    assert.deepEqual(read, expected);
  }
});

test('the gardeners exchange instruments before the answer and a held damper cannot strike the first note', () => {
  const room = newMachineRoom(),
    s = room.bells;
  Object.assign(s, { done: 2, note: 4, wave: 0.005, pitch: 1, damper: 0, felt: 0.4, hammer: 0 });
  soundBells(s, neutral, tool, dt);
  assert.deepEqual([s.done, s.note, s.faults], [3, 0, 0]);
  assert.match(roomStation(room, 'bells').objective, /Trade instruments/);
  while (s.exchange > 0) soundBells(s, neutral, tool, dt);
  soundBells(s, neutral, tool, dt);
  assert.equal(s.wave, 0);
  soundBells(s, neutral, neutral, dt);
  soundBells(s, neutral, tool, dt);
  assert.equal(s.pitch, 0);
  assert.ok(s.wave > 0);
});
