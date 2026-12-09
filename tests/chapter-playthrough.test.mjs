import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { newSession, restartChapter, controlMode } from '../src/campaign/session.ts';
import { areaName } from '../src/campaign/rooftops/traversal.ts';
import { neutral, jumpOnFoot } from '../src/core/player.ts';
import { newCartRun, freightSolids, stepCart } from '../src/campaign/freight/railway.ts';
import { followBoom } from '../src/render/orbit.ts';
import { cameraFraction } from '../src/core/collision.ts';
import {
  newDistrict,
  decks,
  deckAt,
  stepDistrict,
  roofSolids,
  glassReset,
} from '../src/campaign/rooftops/traversal.ts';
import { newDive, dive, intakes } from '../src/campaign/expeditions/diving-bell.ts';
import { newCarillon, playBar, eighth, barScore } from '../src/campaign/shutter/carillon.ts';
import { newGrid, lines, railLength, jointDistance } from '../src/campaign/expeditions/rail-grid.ts';
import {
  fieldDuration,
  fieldTake,
  fieldScene,
  filmSounds,
  answeringBell,
} from '../src/campaign/expeditions/field-scenes.ts';
import { newMatch, tickMatch, finishFilm } from '../src/campaign/match.ts';
import { fieldCamera } from '../src/render/field-camera.ts';
import { readings } from '../src/ui/instruments.ts';
import { mechanismSounds } from '../src/audio/mechanisms.ts';
import { localInput } from '../src/input/local.ts';

const dt = 1 / 60,
  action = { ...neutral, action: true };

test('the freight camera keeps a full character in frame without crossing the wagon from either seat', () => {
  const s = newCartRun(),
    world = freightSolids(s);
  for (const p of [s.seed, s.fan]) {
    const eye = new T.Vector3(p.x, 0.68, p.z),
      cam = new T.PerspectiveCamera(48, 0.84, 0.1, 85),
      resolve = followBoom();
    for (let j = 0; j < 64; j++) {
      const angle = (j * Math.PI) / 32;
      cam.position.set(p.x + 5.9 * Math.sin(angle) - 0.55, p.y + 2.55, p.z + 5.9 * Math.cos(angle));
      resolve(cam, eye, world, dt);
      assert.ok(cam.position.distanceTo(eye) > 2.0, 'camera reached the body at ' + angle);
      assert.ok(cameraFraction(world, eye, cam.position) > 0.998);
      cam.updateMatrixWorld();
      for (const y of [p.y, p.y + 1.14])
        assert.ok(Math.abs(new T.Vector3(p.x, y, p.z).project(cam).y) < 0.87);
    }
  }
});
test('boarding from a running board plants the boots; turning that seat’s camera cannot reverse the drive', () => {
  globalThis.window = new EventTarget();
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => null } });
  try {
    const s = restartChapter(newSession(), 'cart'),
      c = s.cart,
      time = dt;
    Object.assign(c.fan, { x: c.x + 0.39, z: c.z + 0.63, y: 0.41, velocity: 0 });
    stepCart(c, neutral, action, time);
    assert.equal(c.fanAboard, true);
    assert.equal(c.fan.velocity, 0);
    assert.equal(c.fan.y, 0.41);
    assert.equal(controlMode(s, 0), 'walk');
    assert.equal(controlMode(s, 1), 'vehicle');
    const input = localInput(
      () => {},
      () => true,
    );
    input.views[1].yaw = Math.PI;
    input.keys.add('ArrowUp');
    input.keys.add('ShiftRight');
    const mode = controlMode(s, 1),
      intent = input.controls(1, [], time, mode === 'walk', mode === 'walk');
    const z = c.z;
    stepCart(c, neutral, intent, time);
    assert.equal(intent.z, -1);
    assert.equal(intent.boost, undefined);
    assert.ok(c.z < z);
    Object.assign(c, { next: 3, x: 4.6 });
    Object.assign(c.seed, { x: c.x - 0.37, z: c.z + 0.61, y: 0.41, velocity: 0 });
    stepCart(c, action, neutral, time);
    assert.equal(c.seedAboard, true);
    assert.equal(c.seed.y, 0.41);
    assert.equal(controlMode(s, 0), 'vehicle');
  } finally {
    delete globalThis.window;
    if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
    else delete globalThis.localStorage;
  }
});
test('the jump window preserves an air jump off a ledge and buffers one tap ahead of landing', () => {
  const p = newCartRun().seed;
  jumpOnFoot(p, false, true, 4.4, dt);
  jumpOnFoot(p, true, false, 4.4, dt);
  assert.equal(p.velocity, 4.4);
  assert.equal(p.airJumpUsed, false);
  jumpOnFoot(p, false, false, 4.4, dt);
  jumpOnFoot(p, true, false, 4.4, dt);
  assert.equal(p.airJumpUsed, true);
  p.velocity = -2;
  jumpOnFoot(p, false, false, 4.4, dt);
  jumpOnFoot(p, true, false, 4.4, dt);
  assert.equal(p.velocity, -2);
  jumpOnFoot(p, false, true, 4.4, dt);
  assert.equal(p.velocity, 4.4);
  assert.equal(p.buffer, 0);
  jumpOnFoot(p, true, true, 4.4, dt, true);
  assert.equal(p.buffer, 0);
});
test('a shattered storm awning loses both floor and camera collision and repairs after the gardener falls', () => {
  for (const i of [0, 1]) {
    const e = newDistrict();
    e.stage = 4;
    e.workshopComplete = true;
    const row = decks('shutter', 4, i),
      n = row.findIndex((d) => d.kind === 'b');
    assert.ok(n >= 0);
    const r = e.people[i],
      at = deckAt(row[n], n, 0, 0);
    Object.assign(r, { x: at.x, y: at.y, ground: n, launch: n });
    for (let j = 0; j < 40; j++) stepDistrict(e, 'shutter', neutral, neutral, dt);
    assert.ok(r.broken[n] > 0);
    assert.equal(r.ground, -1);
    assert.equal(r.wear >= 0.62, true);
    assert.deepEqual(e.people[1 - i].broken, {});
    const solids = roofSolids(row, r.x, e.clock, 0, 0, 3, r.broken);
    assert.equal(
      solids.some((b) => b.top === at.y && b.faces.every((f) => f.x * r.x < f.limit + 0.001)),
      false,
    );
    for (let j = 0; j < (glassReset + 1) / dt; j++) stepDistrict(e, 'shutter', neutral, neutral, dt);
    assert.deepEqual(r.broken, {});
    assert.equal(r.falls, 1);
  }
});
test('a pinned diver limits the bell in both axes and the equipment readout follows the same seven-metre hose', () => {
  const s = restartChapter(newSession(), 'shutter');
  s.travelling = true;
  s.passage.district.stage = 7;
  const d = s.passage.district.field.dive,
    site = intakes[0];
  Object.assign(d, { x: site.x, y: site.y, bell: site.x, depth: site.y, grip: 0 });
  for (let j = 0; j < 210; j++) dive(d, action, { ...neutral, x: 1, z: 1 }, dt);
  assert.ok(Math.abs(Math.hypot(d.x - d.bell, d.y - d.depth) - d.hose) < 0.00001);
  assert.deepEqual([d.x, d.y, d.grip, d.done], [site.x, site.y, 0, 0]);
  assert.deepEqual(
    readings(s).map((r) => [r.name, r.value]),
    [
      ['pin', 'Holding'],
      ['Air hose', '7.0 / 7 m'],
    ],
  );
});
test('a reverse rail approach meets the same physical stripe and yields exactly one splice sound', () => {
  const s = restartChapter(newSession(), 'cart');
  s.travelling = true;
  s.passage.district.stage = 7;
  const r = s.passage.district.field.rail,
    sound = mechanismSounds();
  for (let edge = 0; edge < lines.length; edge++) {
    r.edge = edge;
    r.node = lines[edge][0];
    const forward = jointDistance(r);
    r.node = lines[edge][1];
    assert.ok(Math.abs(forward + jointDistance(r) - railLength(edge)) < 1e-10);
  }
  assert.deepEqual(sound(s, false), []);
  r.spliced = true;
  assert.deepEqual(sound(s, false), [{ id: 'elec-splice', side: 0, gain: 1 }]);
  assert.deepEqual(sound(s, false), []);
});
test('the diver and tram charts zoom independently of the partner’s close camera', () => {
  const f = newDistrict().field,
    p = { x: 4, y: 0, z: -5 };
  for (const c of ['cart', 'shutter']) {
    const cameras = [0, 1].map(() => new T.PerspectiveCamera(42, 0.8, 0.08, 220)),
      follow = [fieldCamera(), fieldCamera()];
    for (let j = 0; j < 100; j++)
      cameras.forEach((cam, i) => follow[i](cam, c, f, i, p, { yaw: 0, pitch: 0, chart: i === 1 }, dt));
    assert.ok(cameras[1].position.length() > 70);
    assert.ok(cameras[0].position.length() < 30);
    for (let j = 0; j < 100; j++) follow[1](cameras[1], c, f, 1, p, { yaw: 0, pitch: 0, chart: false }, dt);
    assert.ok(cameras[1].position.length() < 32);
  }
});
test('players preselect independently at the carillon; a miss identifies the notes in each unplayed line', () => {
  const m = newCarillon();
  playBar(m, { ...neutral, x: -1 }, { ...neutral, x: 1 }, dt);
  assert.deepEqual(m.selection, [0, 2]);
  assert.deepEqual(m.keys, [1, 1]);
  assert.deepEqual(m.strikes, [0, 0]);
  m.time = -dt;
  playBar(m, action, neutral, dt);
  assert.deepEqual(m.strikes, [1, 0]);
  m.time = 8 * eighth;
  playBar(m, neutral, neutral, dt);
  const masks = barScore(0).map((v) => Array.from(v).reduce((a, n, i) => (n === '.' ? a : a | (1 << i)), 0));
  assert.deepEqual(m.missing, [masks[0] & ~1, masks[1]]);
  assert.equal(m.bar, 0);
  assert.equal(m.misses, 1);
});
for (const [chapter, film] of [
  ['cart', 'inspection'],
  ['shutter', 'soundings'],
]) {
  test(
    chapter +
      ' field reveal triggers on both players’ final landing, freezes play, and skip and expiry agree',
    () => {
      const m = newMatch();
      finishFilm(m);
      m.session = restartChapter(m.session, chapter);
      m.session.travelling = true;
      const p = m.session.passage,
        d = p.district;
      p.finale = true;
      d.workshopComplete = true;
      d.stage = 6;
      d.people.forEach((r, i) => {
        const row = decks(chapter, 6, i),
          last = row.length - 1;
        Object.assign(r, { x: row[last].x, y: row[last].y, ground: last, launch: last, belay: last });
      });
      tickMatch(m, neutral, neutral, dt);
      assert.equal(m.rideFilm, film);
      assert.equal(d.stage, 7);
      const saved = structuredClone(m.session),
        skipped = structuredClone(m);
      finishFilm(skipped);
      for (let t = 0; t < fieldDuration(film) - 0.05; t += dt) tickMatch(m, { ...action, x: 1 }, action, dt);
      assert.deepEqual(m.session, saved);
      assert.equal(m.rideFilm, film);
      while (m.rideFilm) tickMatch(m, action, action, dt);
      assert.deepEqual(m, skipped);
      tickMatch(m, neutral, neutral, dt);
      assert.equal(m.rideFilm, null);
    },
  );
}
test('surfacing together cues the belfry before the score starts, and every take ends on its own final frame', () => {
  const m = newMatch();
  finishFilm(m);
  m.session = restartChapter(m.session, 'shutter');
  m.session.travelling = true;
  const p = m.session.passage,
    d = p.district;
  d.stage = 7;
  p.finale = true;
  d.workshopComplete = true;
  d.field.dive.done = 511;
  tickMatch(m, action, action, dt);
  assert.equal(m.rideFilm, 'belfry');
  assert.equal(d.field.music.active, true);
  const time = d.field.music.time;
  tickMatch(m, action, action, 0.05);
  assert.equal(d.field.music.time, time);
  assert.equal(fieldScene('arrival', 'cart'), 'current');
  assert.equal(fieldScene('arrival', 'shutter'), 'aftersong');
  for (const id of ['inspection', 'current', 'soundings', 'belfry', 'aftersong']) {
    const first = fieldTake(id, 0),
      last = fieldTake(id, fieldDuration(id) + 1);
    assert.equal(first.index, 0);
    assert.equal(first.t, 0);
    assert.equal(last.t, 1);
    assert.ok(last.index > 0);
    assert.notDeepEqual(first.shot.from, first.shot.to);
    assert.notEqual(first.shot.line, last.shot.line);
  }
});

test('the neighborhood answers in sequence, a paused film stays quiet and skipped audio does not pile up', () => {
  const sounds = filmSounds();
  assert.deepEqual(sounds('aftersong', 0), []);
  assert.deepEqual(sounds('aftersong', 0.14), [{ at: 0.12, id: 'bell-low-c4', side: 0, gain: 0.52 }]);
  assert.deepEqual(sounds('aftersong', 0.14), []);
  assert.equal(answeringBell(0.14), 0);
  assert.deepEqual(sounds('aftersong', 1.64), [{ at: 1.62, id: 'bell-high-g4', side: 1, gain: 0.23 }]);
  assert.ok(answeringBell(1.74) > 0.1);
  assert.deepEqual(sounds('aftersong', 6), []);
  assert.deepEqual(sounds(), []);
  assert.deepEqual(sounds('soundings', 0), [{ at: 0, id: 'mech-chain', side: -1, gain: 0.75 }]);
});
test('the last waybill stays docked and advances exactly once after resuming', () => {
  const d = newDistrict();
  d.stage = 1;
  d.workshopComplete = true;
  Object.assign(d.room.points, { done: 3, branch: 2, locked: 2, lever: 1, distance: 6.8, speed: 0.025 });
  stepDistrict(d, 'cart', neutral, action, dt);
  assert.equal(d.room.points.done, 4);
  assert.equal(d.room.points.distance, 6.8);
  assert.ok(d.releaseIn > 1);
  assert.equal(d.moves, 1);
  const saved = structuredClone(d);
  for (const instance of [d, saved]) {
    for (let j = 0; j < 60; j++) stepDistrict(instance, 'cart', action, action, dt);
    assert.equal(instance.stage, 1);
    assert.equal(instance.moves, 1);
    for (let j = 0; j < 5; j++) stepDistrict(instance, 'cart', action, action, dt);
    assert.equal(instance.stage, 2);
    assert.equal(instance.releaseIn, 0);
  }
  assert.deepEqual(d, saved);
});

test('each tram operator stays on the near running board when the train reverses', () => {
  for (const [node, x, z] of [
    [0, -32, -22],
    [1, -10, -24],
  ]) {
    const f = newDistrict().field;
    Object.assign(f.rail, { edge: 0, node });
    const length = Math.hypot(22, 2),
      sign = node === 0 ? 1 : -1;
    const right = new T.Vector3((-2 * sign) / length, 0, (-22 * sign) / length);
    const center = new T.Vector3(x, 0.8, z);
    for (const seat of [0, 1]) {
      const camera = new T.PerspectiveCamera(46, 0.88, 0.08, 220),
        follow = fieldCamera();
      follow(camera, 'cart', f, seat, { x, y: 0.8, z }, undefined, dt);
      const mine = center.clone().addScaledVector(right, seat ? 0.76 : -0.76);
      const other = center.clone().addScaledVector(right, seat ? -0.76 : 0.76);
      assert.ok(camera.position.distanceTo(mine) + 0.38 < camera.position.distanceTo(other));
      camera.updateMatrixWorld();
      mine.project(camera);
      assert.ok(Math.abs(mine.x) < 0.85 && Math.abs(mine.y) < 0.85);
    }
  }
});

test('the surface well hands the location label to the bell loft when its two operators surface', () => {
  const e = newDistrict();
  e.stage = 7;
  assert.equal(areaName('shutter', e), 'The drowned palm house');
  e.field.music.active = true;
  assert.equal(areaName('shutter', e), 'The bell loft');
  assert.equal(areaName('cart', e), 'Copper under the cobbles');
});
