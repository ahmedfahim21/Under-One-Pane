import assert from 'node:assert/strict';
import test from 'node:test';
import { neutral } from '../src/core/player.ts';
import {
  newPearWall,
  rungSpacing,
  footOffsets,
  lastRung,
  harvest,
  pears,
  packingBins,
  ripe,
  catchX,
} from '../src/campaign/rooftops/pear-wall.ts';
import {
  newFerry,
  sailFerry,
  unsafeCompany,
  ballast,
  nextBuoy,
  passengers,
} from '../src/campaign/rooftops/pollinator-ferry.ts';
import { checkpointStore } from '../src/persistence/checkpoints.ts';
import { newSession } from '../src/campaign/session.ts';
import { roomStation, newMachineRoom } from '../src/campaign/rooftops/machine-room.ts';
import {
  laneBounds,
  buoyZ,
  hullZ,
  hullWidthAt,
  buoyGap,
  crossings,
  deckPose,
  deckTop,
  waterline,
} from '../src/campaign/rooftops/ferry-geometry.ts';
import { advance, newDistrict, stepDistrict } from '../src/campaign/rooftops/traversal.ts';
import { gardenPilot } from './support/garden-pilot.mjs';

const dt = 1 / 30,
  use = { ...neutral, action: true },
  tip = { ...neutral, jump: true };
test('either pear in the live tier can be cut, and a misplaced apron sends the same fruit into the gutter', () => {
  const s = newPearWall(),
    p = pears[1];
  assert.deepEqual(
    pears.map((_, i) => ripe(s, i)),
    [true, true, false, false, false, false],
  );
  Object.assign(s, {
    climber: p.x,
    rung: Math.round((p.y - 0.88) / rungSpacing),
    height: Math.round((p.y - 0.88) / rungSpacing) * rungSpacing,
    trolley: -3.4,
  });
  harvest(s, use, neutral, dt);
  assert.deepEqual([s.phase, s.fruit, s.cuts, s.done], ['fall', 1, 1, 0]);
  for (let i = 0; i < 95; i++) harvest(s, use, neutral, dt);
  assert.deepEqual([s.phase, s.fruit, s.cuts, s.faults, s.done], ['trough', 1, 1, 1, 0]);
  s.trolley = s.x;
  harvest(s, neutral, use, dt);
  assert.deepEqual([s.phase, s.catches, s.fruit, s.fault], ['apron', 1, 1, '']);
  s.trolley = packingBins[0].x;
  harvest(s, neutral, tip, dt);
  assert.equal(s.done, 0);
  assert.equal(s.faults, 2);
  assert.equal(s.fruit, 1);
  harvest(s, neutral, neutral, dt);
  s.trolley = packingBins[1].x;
  harvest(s, neutral, tip, dt);
  assert.deepEqual([s.done, s.packed, s.phase, s.fruit], [1, 2, 'tree', -1]);
  assert.deepEqual(
    pears.map((_, i) => ripe(s, i)),
    [true, false, false, false, false, false],
  );
});
test('the catch ring predicts the flight at different frame rates and a closed apron cannot intercept it', () => {
  for (const step of [1 / 30, 1 / 60, 1 / 120])
    for (const open of [true, false]) {
      const s = newPearWall(),
        p = pears[5];
      Object.assign(s, {
        done: 4,
        packed: 15,
        climber: p.x,
        rung: Math.round((p.y - 0.88) / rungSpacing),
        height: Math.round((p.y - 0.88) / rungSpacing) * rungSpacing,
        trolley: catchX(5),
      });
      harvest(s, use, neutral, step);
      for (let i = 0; i < 2 / step; i++) harvest(s, neutral, open ? use : neutral, step);
      assert.equal(s.phase, open ? 'apron' : 'trough');
      assert.equal(s.catches, open ? 1 : 0);
      assert.equal(s.cuts, 1);
    }
});
test('neither unsafe pair can be abandoned and the porter can put a refused passenger back', () => {
  for (const [held, word] of [
    [0, 'beans'],
    [2, 'finch'],
  ]) {
    const f = newFerry();
    f.held = held;
    const before = structuredClone(f);
    sailFerry(f, use, neutral, dt);
    assert.match(f.fault, new RegExp(word));
    assert.deepEqual(f, { ...before, pressed: true, faults: 1, fault: f.fault });
    f.porter = passengers[held].x;
    sailFerry(f, neutral, neutral, dt);
    sailFerry(f, use, neutral, dt);
    assert.equal(f.held, -1);
    assert.deepEqual(f.banks, before.banks);
  }
  const f = newFerry();
  f.held = 1;
  assert.equal(unsafeCompany(f), '');
  sailFerry(f, use, neutral, dt);
  assert.equal(f.phase, 'sail');
  assert.ok(f.gangway > 0);
  assert.equal(f.travel, 0);
});
test('both the gap and the list matter at a reed gate and a scrape retains cargo and the previous gate', () => {
  for (const failure of ['reed', 'heel']) {
    const f = newFerry();
    Object.assign(f, { phase: 'sail', bank: 1, held: 2, banks: [1, 0, 1], gate: 1, speed: 1 });
    const g = nextBuoy(f);
    Object.assign(f, { travel: g.travel - 0.001, lane: g.x, trim: ballast(f) });
    if (failure === 'reed') {
      f.travel = g.travel - 0.16;
      f.lane = 2;
    } else {
      f.trim = -1;
      f.heel = 0.9;
    }
    const start = f.travel;
    for (let i = 0; i < 90 && !f.faults; i++) sailFerry(f, neutral, use, dt);
    assert.ok(f.travel >= start, 'contact must stop forward motion without teleporting backward');
    assert.deepEqual([f.faults, f.gate, f.held, f.legs], [1, 1, 2, 0]);
    assert.ok(f.recoil > 0);
    assert.ok(f.travel < g.travel);
    assert.deepEqual(f.banks, [1, 0, 1]);
  }
});
test('all seven crossings keep physical cargo on the boat until the porter puts it ashore', () => {
  const room = newMachineRoom(),
    s = room.ferry,
    manifest = [];
  let unloads = 0;
  for (let n = 0; n < 5000 && s.done < 3; n++) {
    const before = s.phase,
      banks = [...s.banks],
      held = s.held;
    sailFerry(s, ...gardenPilot(room, 'ferry'), dt);
    if (before === 'dock' && s.phase === 'sail') manifest.push(s.held);
    if (before === 'sail' && s.phase === 'unload') {
      assert.deepEqual(s.banks, banks);
      assert.equal(s.held, held);
      unloads++;
    }
    if (before === 'unload' && s.phase === 'dock') {
      banks[held] = s.bank;
      assert.deepEqual(s.banks, banks);
    }
  }
  assert.equal(manifest.length, 7);
  assert.equal(manifest[0], 1);
  assert.equal(manifest.at(-1), 1);
  assert.ok(manifest.includes(-1));
  assert.equal(unloads, 5);
  assert.deepEqual([s.legs, s.bank, s.banks, s.held, s.done, s.faults], [7, 1, [1, 1, 1], -1, 3, 0]);
});
test('saves from the former plate ferry preserve bank assignments and resume a legal remaining route', () => {
  for (const [old, release] of [
    [[1, 1, 0, 1], 0],
    [[1, 1, 1, 1], 0.56],
  ]) {
    const session = newSession(),
      d = session.passage.district;
    session.travelling = true;
    d.stage = 5;
    d.saved = 14;
    const expected = structuredClone(session);
    delete d.room.orchard;
    delete d.room.ferry;
    d.state = old;
    d.releaseIn = release;
    const loaded = checkpointStore(
      () => session,
      () => ({ getItem: () => JSON.stringify(session) }),
    ).readCheckpoint();
    assert.ok(loaded);
    const f = expected.passage.district.room.ferry;
    Object.assign(f, { bank: old[0], banks: old.slice(1), done: old.slice(1).reduce((a, b) => a + b) });
    expected.passage.district.releaseIn = release;
    assert.deepEqual(loaded, expected);
    const initial = roomStation(loaded.passage.district.room, 'ferry');
    assert.equal(initial.meters[0].name, 'Dry garden quay');
    for (let i = 0; i < 5000 && f.done < 3; i++)
      sailFerry(f, ...gardenPilot(expected.passage.district.room, 'ferry'), dt);
    assert.deepEqual(f.banks, [1, 1, 1]);
    assert.equal(f.faults, 0);
  }
});

test('rolling ladder locks under load and always has a planted boot, including a mid-step release', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
    const s = newPearWall();
    for (let n = 0; n < 4 / dt; n++) harvest(s, { ...neutral, x: 1 }, neutral, dt);
    assert.equal(s.climber, 3.17);
    const climb = { ...neutral, x: -1, z: -1 };
    for (let n = 0; n < 3 / dt; n++) {
      harvest(s, climb, neutral, dt);
      const boots = footOffsets(s.height).map((d) => (s.height + d) / rungSpacing);
      assert.ok(boots.some((y) => Math.abs(y - Math.round(y)) < 1e-7));
      assert.equal(s.climber, 3.17);
    }
    assert.equal(s.rung, lastRung);
    harvest(s, { ...neutral, z: 1 }, neutral, dt);
    for (let n = 0; n < 1 / dt; n++) harvest(s, { ...neutral, x: -1 }, neutral, dt);
    assert.equal(s.height, (lastRung - 1) * rungSpacing);
    assert.equal(s.climber, 3.17);
    for (let n = 0; n < 4 / dt; n++) harvest(s, { ...neutral, z: 1 }, neutral, dt);
    assert.equal(s.height, 0);
    for (let n = 0; n < 4 / dt; n++) harvest(s, { ...neutral, x: -1 }, neutral, dt);
    assert.equal(s.climber, -3.17);
  }
});
test('neither bow nor stern penetrates reed fenders in either direction, even at a bad approach angle', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120])
    for (const bank of [0, 1]) {
      const room = newMachineRoom(),
        f = room.ferry;
      Object.assign(f, { phase: 'sail', bank, held: 1, lane: bank ? -2.7 : 2.7 });
      let blocked = false;
      for (let n = 0; n < 25 / dt && f.phase === 'sail'; n++) {
        const [a, b] = gardenPilot(room, 'ferry');
        sailFerry(f, a, blocked ? b : { ...use, x: bank ? -1 : 1 }, dt);
        if (f.faults) blocked = true;
        if (f.phase !== 'sail') break;
        for (const gate of crossings) {
          // Sample the inclined hull in world space independently of the clipped-polygon solver.
          for (let z = -1.51; z <= 1.51; z += 0.03)
            for (const side of [-1, 1]) {
              const x = side * hullWidthAt(z);
              const worldZ = hullZ(f.bank, f.travel) + z * Math.cos(f.yaw) - x * Math.sin(f.yaw);
              if (Math.abs(worldZ - buoyZ(gate.at)) > 0.07) continue;
              const worldX = f.lane + x * Math.cos(f.yaw) + z * Math.sin(f.yaw);
              assert.ok(Math.abs(worldX - gate.x) <= buoyGap - 0.0799);
            }
        }
        const [left, right] = laneBounds(f.bank, f.travel, f.yaw);
        assert.ok(f.lane >= left - 1e-6 && f.lane <= right + 1e-6);
      }
      assert.ok(blocked);
      assert.equal(f.phase, 'unload');
      assert.equal(f.bank, 1 - bank);
      assert.equal(f.held, 1);
    }
});
test('both crew positions follow the rendered deck plane at either list, through the entire bob cycle', () => {
  for (const roll of [-0.3, 0, 0.3])
    for (const bob of [-0.047, 0.047])
      for (const localX of [-0.6, 0.48, 0.6]) {
        const { x, y } = deckPose(localX, roll, bob);
        assert.ok(Math.abs(-x * Math.sin(roll) + (y - waterline - bob) * Math.cos(roll) - deckTop) < 1e-8);
        assert.ok(Math.abs(x * Math.cos(roll) + (y - waterline - bob) * Math.sin(roll) - localX) < 1e-8);
      }
});
test('carrying a roof control into a workshop requires a fresh tap before using the tool', () => {
  for (const stage of [1, 5]) {
    const d = newDistrict();
    d.stage = stage - 1;
    advance(d, 'bridge', use, tip);
    stepDistrict(d, 'bridge', use, tip, dt);
    assert.deepEqual([d.room.orchard.cuts, d.room.ferry.faults, d.room.ferry.phase], [0, 0, 'dock']);
    if (stage === 5) {
      stepDistrict(d, 'bridge', neutral, neutral, dt);
      stepDistrict(d, 'bridge', use, neutral, dt);
      assert.equal(d.room.ferry.faults, 1);
    }
  }
});

test('a still tiller cannot propel the punt, and the bow turns into a powered change of course', () => {
  const f = newFerry();
  Object.assign(f, { phase: 'sail', held: 1 });
  const steer = { ...neutral, x: 1 };
  for (let i = 0; i < 30; i++) sailFerry(f, neutral, steer, 1 / 60);
  assert.deepEqual([f.travel, f.speed, f.lane, f.yaw], [0, 0, 0, 0]);
  for (let i = 0; i < 24; i++) sailFerry(f, neutral, { ...steer, action: true }, 1 / 60);
  assert.ok(f.yaw < 0 && f.lane > 0 && f.travel > 0);
  const helm = deckPose(0.48, 0.22, 0.025, -0.44, f.yaw);
  const localX = helm.x * Math.cos(f.yaw) - helm.z * Math.sin(f.yaw);
  assert.ok(
    Math.abs(-localX * Math.sin(0.22) + (helm.y - waterline - 0.025) * Math.cos(0.22) - deckTop) < 1e-7,
  );
});

test('an in-flight save predating hull yaw and the ladder retains the picked pear and ferry cargo', () => {
  const session = newSession(),
    d = session.passage.district;
  Object.assign(d.room.orchard, {
    done: 2,
    packed: 3,
    fruit: 3,
    phase: 'fall',
    height: 2.39,
    climber: -1.88,
    y: 3.1,
    vy: -3.7,
  });
  Object.assign(d.room.ferry, { phase: 'sail', held: 1, travel: 0.09, lane: -0.3, trim: 0.12, speed: 0.4 });
  const expected = structuredClone(session);
  expected.passage.district.room.orchard.rung = Math.round(2.39 / rungSpacing);
  expected.passage.district.field.moth.altitude = 2.85;
  for (const key of ['rung', 'pushSpeed', 'rollSpeed']) delete d.room.orchard[key];
  for (const key of ['yaw', 'sideSpeed', 'contact', 'gangway', 'quayX', 'berthOffset'])
    delete d.room.ferry[key];
  delete d.field.moth.altitude;
  delete d.field.moth.landed;
  const loaded = checkpointStore(
    () => session,
    () => ({ getItem: () => JSON.stringify(session) }),
  ).readCheckpoint();
  assert.deepEqual(loaded, expected);
});

test('orchard guidance follows the wheel brake, catch position and destination of the actual fruit', () => {
  const room = newMachineRoom(), s = room.orchard;
  const read = () => roomStation(room, 'orchard');
  assert.match(read().tips[0], /Roll right/);
  for (let n = 0; n < 18; n++) harvest(s, { ...neutral, z: -1 }, neutral, dt);
  const x = s.climber;
  harvest(s, { ...neutral, x: 1 }, neutral, dt);
  assert.equal(s.climber, x);
  assert.equal(read().meters[0].value, 'Wheels locked');
  assert.match(read().tips[0], /all the way down/);
  for (let n = 0; n < 60; n++) harvest(s, { ...neutral, z: 1 }, neutral, dt);
  assert.equal(read().meters[0].value, 'Wheels unlocked');

  for (const i of [1, 0]) {
    const p = pears[i], bin = packingBins[p.bin];
    const rung = Math.round((p.y - 0.88) / rungSpacing);
    Object.assign(s, { climber: p.x, rung, height: rung * rungSpacing, trolley: 0 });
    assert.match(read().tips[0], /until Nell/);
    assert.match(read().tips[1], new RegExp(catchX(i) < 0 ? 'Roll left' : 'Roll right'));
    s.trolley = catchX(i);
    harvest(s, neutral, use, dt);
    assert.match(read().tips[0], /Tap Tool/);
    harvest(s, use, use, dt);
    assert.equal(s.phase, 'fall');
    assert.match(read().tips[1], /until the pear lands/);
    while (s.phase === 'fall') harvest(s, neutral, use, dt);
    assert.equal(s.phase, 'apron');
    assert.equal(read().meters[1].value, bin.name);
    assert.match(read().tips[1], new RegExp('Roll .*' + bin.name));
    s.trolley = bin.x;
    assert.match(read().tips[1], /Tap Jump/);
    harvest(s, neutral, tip, dt);
  }
  assert.equal(s.done, 2);
  assert.equal(read().objective, 'Clip, catch and pack the pears · 2 / 6 packed');
  Object.assign(s, { done: 6, packed: 63 });
  assert.deepEqual(read().tips, ['', '']);
});
