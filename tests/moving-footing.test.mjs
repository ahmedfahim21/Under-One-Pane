import test from 'node:test';
import assert from 'node:assert/strict';
import { newSession, restartChapter } from '../src/campaign/session.ts';
import { checkpointStore } from '../src/persistence/checkpoints.ts';
import { neutral } from '../src/core/player.ts';
import { bodyHeight, propFloor } from '../src/core/collision.ts';
import {
  decks,
  deckAt,
  deckUnderBoots,
  newDistrict,
  stepDistrict,
} from '../src/campaign/rooftops/traversal.ts';
import {
  landings,
  liftBeamHeight,
  liftRider,
  newFreightMachines,
  rideLift,
  shelfX,
  shelfHalfWidth,
} from '../src/campaign/rooftops/freight-machines.ts';
import {
  bellWalk,
  crossIris,
  irisFooting,
  newStormMachines,
} from '../src/campaign/rooftops/storm-machines.ts';
import { newCartRun, stepCart, freightSolids } from '../src/campaign/freight/railway.ts';
import {
  footholds,
  ladderLane,
  leafHeight,
  leafScale,
  newShutterRun,
  stepShutter,
} from '../src/campaign/shutter/footholds.ts';

const use = { ...neutral, action: true };
const close = (x, y) => assert.ok(Math.abs(x - y) < 1e-6, `${x} != ${y}`);

for (const hz of [30, 60, 120]) {
  const dt = 1 / hz;
  test('lift takes off, clears the beam and lands on a descending cage at ' + hz + ' Hz', () => {
    const s = newFreightMachines().gears,
      port = landings[1];
    Object.assign(s, { done: 1, height: port.y });
    rideLift(s, { ...neutral, jump: true, x: 1 }, neutral, dt);
    let apex = 0;
    for (let i = 0; i < hz && !s.shore; i++) {
      rideLift(s, neutral, neutral, dt);
      const foot = liftRider(s);
      apex = Math.max(apex, foot.y);
      assert.ok(foot.y + bodyHeight < liftBeamHeight - 0.115);
    }
    assert.ok(apex > port.y + 0.6);
    assert.deepEqual(liftRider(s), { x: shelfX, y: port.y, airborne: false });
    rideLift(s, use, neutral, dt);
    rideLift(s, { ...neutral, x: -1, jump: true }, neutral, dt);
    for (let i = 0; i < hz && s.flight; i++) rideLift(s, neutral, { ...neutral, z: 0.28 }, dt);
    assert.deepEqual([s.done, s.rescue, s.faults], [2, 0, 0]);
    assert.deepEqual(liftRider(s), { x: 0, y: s.height, airborne: false });
    assert.ok(s.height < port.y - 0.2);
  });
  test('a bad lift jump stops at the shelf lip and the sling returns continuously at ' + hz + ' Hz', () => {
    const s = newFreightMachines().gears;
    rideLift(s, { ...neutral, jump: true, x: -1 }, neutral, dt);
    let prev = liftRider(s);
    let caught = false;
    for (let i = 0; i < 3 * hz; i++) {
      rideLift(s, neutral, neutral, dt);
      const p = liftRider(s);
      assert.ok(Math.hypot(p.x - prev.x, p.y - prev.y) < 7 * dt);
      if (s.rescue) {
        caught = true;
        assert.ok(Math.abs(p.x) <= shelfX - shelfHalfWidth - 0.19);
      }
      prev = p;
    }
    assert.ok(caught);
    assert.deepEqual([s.done, s.faults, s.pulled, s.flight, s.rescue], [0, 1, false, 0, 0]);
    assert.deepEqual(prev, { x: 0, y: 0, airborne: false });
  });
  test(
    'an unlit pane catches a missed jump at the failed row and returns both travellers at ' + hz + ' Hz',
    () => {
      const s = newStormMachines().iris;
      Object.assign(s, { row: 3, lane: 0 });
      crossIris(s, { ...neutral, jump: true, x: 1 }, neutral, dt);
      let last = irisFooting(s),
        fall = 0,
        carried = false;
      for (let i = 0; i < 4 * hz; i++) {
        crossIris(s, { ...neutral, jump: true }, neutral, dt);
        const p = irisFooting(s);
        assert.ok(Math.hypot(p.row - last.row, p.lane - last.lane, p.y - last.y) < 8 * dt);
        if (s.recoil) {
          if (!fall) {
            assert.equal(s.missedRow, 4);
            assert.ok(p.row > 3.96);
          }
          fall++;
          if (!p.airborne && p.row > 0.5 && p.row < 3.5) carried = true;
        }
        last = p;
      }
      assert.ok(fall > hz && carried);
      assert.deepEqual([s.done, s.row, s.lane, s.faults, s.air, s.recoil], [0, 0, 1, 1, 0, 0]);
      assert.deepEqual(last, { lane: 1, row: 0, y: 0, vertical: 0, airborne: false });
    },
  );
}

for (const chapter of ['cart', 'shutter'])
  for (const seat of [0, 1]) {
    test(chapter + ' moving roof keeps seat ' + seat + ' planted when their partner works the drive', () => {
      const s = newDistrict(),
        ds = decks(chapter, 0, seat);
      const index = ds.findIndex((d) => d.kind === 'm' || d.kind === 'v');
      assert.ok(index > 0);
      const p = s.people[seat],
        at = () => deckAt(ds[index], index, s.clock, s.drives[seat]);
      Object.assign(p, { ground: index, launch: index, x: at().x + 0.11, y: at().y, z: 0.32 });
      for (let i = 0; i < 90; i++) {
        const drive = { ...use, z: i < 55 ? -1 : 1 };
        stepDistrict(s, chapter, seat ? drive : neutral, seat ? neutral : drive, 1 / 60);
        close(p.x - at().x, 0.11);
        close(p.y, at().y);
        close(p.z, 0.32);
        assert.deepEqual([p.ground, p.vy, p.moving], [index, 0, false]);
      }
    });
  }

test('both gardeners walk around the receiver cabinets and clear each other throughout the exchange', () => {
  for (const x of [-2.04, 0, 2.04])
    for (const z of [-1.55, 0, 1.55])
      for (let i = 0; i <= 160; i++) {
        const pair = [0, 1].map((n) => bellWalk(n, x, z, i / 160));
        for (const p of pair)
          for (const tube of [-1.55, 0, 1.55]) {
            assert.ok(Math.abs(p.z - 0.87) > 0.48 || Math.abs(p.x - tube) > 0.44);
          }
        assert.ok(Math.hypot(pair[0].x - pair[1].x, pair[0].z - pair[1].z) > 0.39);
      }
});

test('board from the far side of the seed wagon and follow the same plank through acceleration', () => {
  const s = newCartRun();
  Object.assign(s, { next: 3, x: 4.6, z: -0.61, fanAboard: true });
  Object.assign(s.seed, { x: s.x + 0.15, z: s.z - 0.9 });
  let airborne = false,
    aboard = false,
    last = { ...s.seed };
  for (let i = 0; i < 360; i++) {
    stepCart(s, i ? neutral : use, use, 1 / 60);
    assert.ok(Math.hypot(s.seed.x - last.x, s.seed.z - last.z, s.seed.y - last.y) < 0.105);
    assert.ok(s.seedAboard);
    const m = s.mounts[0];
    if (m.leg) {
      close(s.x, 4.6);
      if (m.leg < 4) close(s.seed.y, 0);
    }
    if (m.hop > 0 && s.seed.y > 0.45) airborne = true;
    if (!m.leg) {
      aboard = true;
      close(s.seed.x, s.x - 0.37);
      close(s.seed.z, s.z + 0.75);
      close(s.seed.y, propFloor(freightSolids(s), s.seed, 0));
      assert.equal(s.seed.moving, false);
    }
    last = { ...s.seed };
    if (s.won) break;
  }
  assert.ok(airborne && aboard && s.won);
});
test('each gardener rises with a growing shutter step and remains planted after it finishes', () => {
  for (const seat of ['seed', 'fan']) {
    const s = newShutterRun();
    const d = footholds[0];
    Object.assign(s, { grown: 1, leafTime: 0.085 });
    const p = s[seat],
      y = () => d.y - leafHeight + leafHeight * leafScale(s, 0);
    Object.assign(p, { x: d.x, z: ladderLane, y: y() });
    for (let i = 0; i < 40; i++) {
      stepShutter(s, neutral, neutral, 1 / 120);
      close(p.y, y());
      assert.equal(p.velocity, 0);
    }
    close(p.y, d.y);
  }
});

test('the gardener can board around the buffer end of the starting wagon', () => {
  const s = newCartRun();
  Object.assign(s.fan, { x: s.x - 0.97, z: s.z + 0.4 });
  const firstX = s.fan.x;
  for (let i = 0; i < 180; i++) stepCart(s, neutral, i === 0 ? use : neutral, 1 / 60);
  assert.ok(firstX < s.x && s.fanAboard);
  assert.deepEqual([s.mounts[1].leg, s.fan.x, s.fan.y, s.fan.z], [0, s.x + 0.37, 0.41, s.z + 0.75]);
});
test('boarding away from the driving position takes steps along the running board', () => {
  const s = newCartRun();
  Object.assign(s.fan, { x: s.x - 0.45, z: s.z + 0.62, y: 0.41 });
  const startX = s.fan.x;
  stepCart(s, neutral, use, 1 / 60);
  assert.equal(s.mounts[1].leg, 5);
  assert.ok(s.fan.x - startX < 0.06);
  for (let i = 0; i < 70; i++) stepCart(s, neutral, neutral, 1 / 60);
  assert.deepEqual([s.mounts[1].leg, s.fan.x, s.fan.y, s.fan.z], [0, s.x + 0.37, 0.41, s.z + 0.75]);
});

test('an old midair checkpoint resumes on the lift arc and preserves the other machines', () => {
  const saved = restartChapter(newSession(), 'cart');
  saved.travelling = true;
  saved.passage.district.stage = 3;
  const rooms = saved.passage.district.room;
  Object.assign(rooms.points, { done: 4, distance: 6.87 });
  Object.assign(rooms.gears, { height: 2.5, startY: 2.5, endY: 2.5, flight: 0.38, to: -1, from: 0 });
  delete rooms.gears.riderY;
  delete rooms.gears.riderV;
  delete rooms.iris.missedRow;
  delete saved.cart.mounts;
  delete saved.cart.growthTime;
  delete saved.shutter.leafTime;
  const restore = checkpointStore(
    () => saved,
    () => ({ getItem: () => JSON.stringify(saved) }),
  ).readCheckpoint();
  assert.ok(restore);
  assert.deepEqual(restore.passage.district.room.points, rooms.points);
  assert.deepEqual(
    restore.cart.mounts.map((m) => m.leg),
    [0, 0],
  );
  assert.deepEqual(restore.cart.growthTime, [1, 1, 1]);
  assert.deepEqual([restore.shutter.leafTime, restore.passage.district.room.iris.recoil], [1, 0]);
  const lift = restore.passage.district.room.gears;
  assert.ok(liftRider(lift).y > 2.9);
  for (let i = 0; i < 60; i++) rideLift(lift, neutral, neutral, 1 / 60);
  assert.deepEqual([lift.done, lift.shore, lift.faults], [0, -1, 0]);
  close(liftRider(lift).y, 2.5);
});

for (const hz of [30, 60, 120]) {
  test('a jump keeps the moving gantry’s speed until landing at ' + hz + ' Hz', () => {
    const dt = 1 / hz;
    for (const seat of [0, 1]) {
      const e = newDistrict(),
        list = decks('cart', 0, seat);
      const index = list.findIndex((d) => d.kind === 'm'),
        p = e.people[seat];
      const at = () => deckAt(list[index], index, e.clock, e.drives[seat]);
      Object.assign(p, { x: at().x, y: at().y, ground: index, launch: index });
      const step = (input, partner) =>
        stepDistrict(e, 'cart', seat ? partner : input, seat ? input : partner, dt);
      const before = at();
      step({ ...neutral, jump: true }, use);
      assert.equal(p.ground, -1);
      assert.equal(p.moving, false);
      const speed = (at().x - before.x) / dt;
      close(p.platformVX, speed);
      close(p.vy, 5.25 + (at().y - before.y) / dt - 13 * dt);
      const start = p.x;
      for (let i = 0; i < Math.round(hz * 0.1); i++) step(neutral, use);
      const elapsed = Math.round(hz * 0.1) * dt;
      close(p.x - start, (speed * (1 - Math.exp(-1.65 * elapsed))) / 1.65);
      // Arrest the rider above the original deck with steering and land back aboard.
      for (let i = 0; i < hz * 2 && p.ground < 0; i++)
        step({ ...neutral, x: Math.abs(p.x - at().x) > 0.15 ? Math.sign(at().x - p.x) : 0 }, use);
      assert.equal(p.ground, index);
      assert.equal(p.platformVX, 0);
      close(p.y, at().y);
      const foot = p.x - at().x;
      for (let i = 0; i < 15; i++) step(neutral, neutral);
      close(p.x - at().x, foot);
    }
  });
}
test('a jump from a shutter lift is relative to its rising or descending floor', () => {
  for (const rising of [true, false])
    for (const seat of [0, 1]) {
      const e = newDistrict(),
        list = decks('shutter', 0, seat),
        i = list.findIndex((d) => d.kind === 'v');
      e.drives[seat] = rising ? 0 : 1;
      const p = e.people[seat],
        old = deckAt(list[i], i, 0, e.drives[seat]);
      Object.assign(p, { ground: i, launch: i, x: old.x, y: old.y });
      const jump = { ...neutral, jump: true },
        partner = rising ? use : neutral;
      stepDistrict(e, 'shutter', seat ? partner : jump, seat ? jump : partner, 1 / 60);
      const now = deckAt(list[i], i, e.clock, e.drives[seat]);
      assert.equal(p.ground, -1);
      assert.ok(rising ? now.y > old.y : now.y < old.y);
      close(p.vy - (now.y - old.y) * 60, 5.25 - 13 / 60);
    }
});
test('the landing shadow tracks only an intact deck underneath the gardener', () => {
  const e = newDistrict(),
    list = decks('cart', 0, 0),
    i = list.findIndex((d) => d.kind === 'm'),
    p = e.people[0];
  const at = deckAt(list[i], i, 1, 0.2);
  Object.assign(p, { x: at.x, y: at.y + 1, ground: -1 });
  const spot = () => deckUnderBoots(list, p, 1, 0.2, 0);
  assert.deepEqual(spot(), { ...at, w: list[i].w });
  p.broken[i] = 0;
  assert.equal(spot(), undefined);
  delete p.broken[i];
  p.y = at.y - 0.3;
  assert.equal(spot(), undefined);
  p.y = at.y + 0.6;
  p.z = 2.1;
  assert.equal(spot(), undefined);
  p.z = 0;
  p.x = at.x + list[i].w + 0.17;
  assert.equal(spot(), undefined);
});

test('a rising shutter lift catches upward-moving boots before its side pushes the runner away', () => {
  for (const hz of [30, 60, 120])
    for (const seat of [0, 1]) {
      const e = newDistrict(),
        ls = decks('shutter', 0, seat),
        i = ls.findIndex((d) => d.kind === 'v');
      const at = deckAt(ls[i], i, 0, 0),
        p = e.people[seat],
        dt = 1 / hz;
      Object.assign(p, {
        ground: -1,
        launch: i,
        x: at.x + 0.28,
        z: 0.23,
        y: at.y + dt * 0.95,
        vy: 0.78,
        airJump: true,
      });
      stepDistrict(e, 'shutter', seat ? use : neutral, seat ? neutral : use, dt);
      const floor = deckAt(ls[i], i, e.clock, e.drives[seat]);
      assert.deepEqual([p.ground, p.vy, p.airJump, p.falls], [i, 0, false, 0]);
      close(p.x, at.x + 0.28);
      close(p.z, 0.23);
      close(p.y, floor.y);
    }
});
