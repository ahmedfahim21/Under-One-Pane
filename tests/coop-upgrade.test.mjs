import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seatDevices, holdSwitch } from '../src/input/seats.ts';
import { decks, graftFloor, newDistrict, stepDistrict, roofSolids, roofSignal } from '../src/campaign/rooftops/traversal.ts';
import { walkAgainstSolids, shoulderRadius } from '../src/core/collision.ts';
import { Group, MeshBasicMaterial } from 'three';
import { willowCrossing } from '../src/render/willow-crossing.ts';
import { grafts, graftSight, graftBed, mirrorStand, newHeliostat, tendGraft, graftLeaf } from '../src/campaign/rooftops/heliostat.ts';
import { newSession } from '../src/campaign/session.ts';
import { checkpointStore } from '../src/persistence/checkpoints.ts';
import { neutral } from '../src/core/player.ts';
import { newDelivery, deliver } from '../src/campaign/shutter/delivery.ts';
import { newPollinator, fly, flowerPosition } from '../src/campaign/expeditions/pollinator.ts';

const dt = 1 / 30,
  tool = { ...neutral, action: true };

test('each seat owns its slot through holes, removals, replacements, and reverse reconnect', () => {
  const devices = seatDevices(),
    x = { id: 'Xbox' },
    y = { id: 'DualSense' };
  assert.ok(devices.claim(0, 0, [x, y]));
  assert.ok(devices.claim(1, 1, [x, y]));
  assert.equal(devices.claim(0, 1, [x, y]), false);
  const original = structuredClone(devices.seats[1]);
  assert.ok(devices.poll([null, y]));
  assert.equal(devices.pad(0, [null, y]), null);
  assert.equal(devices.pad(1, [null, y]), y);
  assert.deepEqual(devices.seats[1], original);
  assert.equal(devices.pad(0, [x, y]), null);
  devices.disconnect(1);
  assert.ok(devices.claim(1, 0, [y, x]));
  assert.ok(devices.claim(0, 1, [y, x]));
  assert.equal(devices.pad(0, [y, x]), x);
  assert.equal(devices.pad(1, [y, x]), y);
  assert.ok(devices.poll([y, { id: 'Other' }]));
  assert.ok(devices.claim(0, -1, [y, null]));
  assert.equal(devices.seats[0].slot, -1);
  assert.equal(devices.pad(1, [y, null]), y);
});
test('a toggled hold requires a fresh press after reset and ordinary tools follow the physical button', () => {
  const s = holdSwitch();
  s.sample(false, true);
  assert.ok(s.sample(true, true));
  assert.ok(s.sample(false, true));
  assert.equal(s.sample(true, true), false);
  s.clear();
  assert.equal(s.sample(true, true), false);
  s.sample(false, true);
  assert.ok(s.sample(true, true));
  s.clear();
  assert.ok(s.sample(true, false));
  assert.equal(s.sample(false, false), false);
});
test('a graft requires both jobs on the same live bud; light fades on a missed alignment', () => {
  const s = newHeliostat(),
    g = grafts[0];
  s.aim = g.beam;
  s.wind = g.bend;
  const before = structuredClone(s);
  for (let i = 0; i < 65; i++) tendGraft(s, neutral, tool, dt);
  assert.equal(s.light, 0);
  assert.deepEqual(s, { ...before, blowing: true });
  for (let i = 0; i < 12; i++) tendGraft(s, tool, tool, dt);
  assert.ok(s.light > 0.2);
  const partial = s.light;
  tendGraft(s, tool, neutral, dt);
  assert.ok(s.light < partial);
  s.aim = 0.8;
  for (let i = 0; i < 80; i++) tendGraft(s, tool, tool, dt);
  assert.equal(s.grown, 0);
  assert.equal(s.light, 0);
  for (const target of grafts) {
    s.aim = target.beam;
    s.wind = target.bend;
    assert.equal(graftLeaf(s), s.aim);
    for (let j = 0; j < 36; j++) tendGraft(s, tool, tool, dt);
  }
  assert.equal(s.grown, 3);
  const complete = structuredClone(s);
  assert.equal(tendGraft(s, tool, tool, dt), false);
  assert.deepEqual(s, complete);
});
test('light on a bud outside its aperture tells both players what is missing, for every graft', () => {
  for (const [index, target] of grafts.entries()) {
    const s = { ...newHeliostat(), grown: index, wind: target.bend + 0.24, powered: true, blowing: true };
    s.aim = graftLeaf(s);
    let sight = graftSight(s);
    assert.equal(sight.onBud, true);
    assert.equal(sight.onMark, false);
    assert.equal(sight.charging, false);
    assert.ok(sight.aimError < 0);
    tendGraft(s, tool, tool, dt);
    assert.equal(s.light, 0);
    s.aim = target.beam;
    sight = graftSight(s);
    assert.equal(sight.onMark, true);
    assert.equal(sight.onBud, false);
    assert.ok(sight.leafError < 0);
    s.wind = target.bend;
    s.blowing = false;
    assert.equal(graftSight(s).charging, false);
    tendGraft(s, tool, tool, dt);
    assert.equal(graftSight(s).charging, true);
    assert.ok(s.light > 0);
  }
});

test('the visible willow front and the sole collider meet across the full gap as each span unfolds', () => {
  for (const side of [0, 1]) {
    const row = decks('bridge', 3, side);
    const root = new Group();
    const draw = willowCrossing(root, new MeshBasicMaterial(), side);
    const mesh = root.children[0];
    for (let bay = 0; bay < 3; bay++) {
      const origin = row[2 * bay], span = row[2 * bay + 1], far = row[2 * bay + 2];
      assert.ok(Math.abs(origin.x + origin.w - span.x + span.w) < 1e-8);
      assert.ok(Math.abs(far.x - far.w - span.x - span.w) < 1e-8);
      const mirror = { ...newHeliostat(), grown: bay + 1, openedAt: 4 };
      for (const age of [0, 0.055, 0.27, 0.6, 0.85, 2]) {
        const foot = graftFloor(row, mirror, 4 + age)[2 * bay + 1];
        draw(span.x - span.w, span.w * 2, foot.w * 2);
        assert.equal(mesh.visible, age > 0);
        if (!mesh.visible) continue;
        const points = mesh.geometry.attributes.position, ids = mesh.geometry.index;
        let max = -Infinity;
        for (let i = 0; i < mesh.geometry.drawRange.count; i++)
          max = Math.max(max, points.getX(ids.getX(i)) * mesh.scale.x + mesh.position.x);
        assert.ok(Math.abs(max - foot.x - foot.w) < 1e-6);
      }
      delete mirror.openedAt;
      assert.deepEqual(graftFloor(row, mirror, 0)[2 * bay + 1], span);
    }
  }
});

test('both gardeners walk all three western grafts without jumping or dropping at a join', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
    const e = newDistrict();
    e.stage = 3;
    for (let bay = 0; bay < 3; bay++) {
      Object.assign(e.mirror, { aim: grafts[bay].beam, wind: grafts[bay].bend });
      while (e.mirror.grown === bay) stepDistrict(e, 'bridge', tool, tool, dt);
      for (let frame = 0; frame < 5 / dt && e.stage === 3 && e.people.some(p => p.ground !== 2 * bay + 2); frame++) {
        const input = e.people.map(p => ({ ...neutral, x: p.ground === 2 * bay + 2 ? 0 : 1 }));
        stepDistrict(e, 'bridge', ...input, dt);
        for (const p of e.people) assert.ok(p.ground >= 0 && p.y === 0 && !p.falls);
      }
      if (bay < 2) assert.deepEqual(e.people.map(p => p.ground), [2 * bay + 2, 2 * bay + 2]);
    }
    assert.equal(e.stage, 4);
  }
});

test('mirror and planting bed stop both gardeners and the shared roof beacons block at foot and globe height', () => {
  for (const [side, f] of [mirrorStand, graftBed].entries()) {
    const e = newDistrict(); e.stage = 3;
    const p = e.people[side]; p.x = f.x;
    for (let i = 0; i < 30; i++) stepDistrict(e, 'bridge', side ? neutral : { ...neutral, z: -1 },
      side ? { ...neutral, z: -1 } : neutral, dt);
    assert.ok(Math.abs(p.z - (f.z + f.depth / 2 + shoulderRadius)) < 0.001);
    assert.equal(p.ground, 0);
  }
  for (const chapter of ['bridge','cart','shutter']) {
    for (const side of [0,1]) {
      const row = decks(chapter, 0, side);
      const shapes = roofSolids(row, 0, 0, 0, 0);
      for (const [height, extent] of [[0,0.045 + shoulderRadius],[1.52,0.14 + shoulderRadius]]) {
        const p = { x: -1, z: roofSignal.z, y: height };
        walkAgainstSolids(shapes, p, 1, p.z);
        assert.ok(Math.abs(p.x + extent) < 0.001, chapter + ' post');
      }
    }
  }
});

test('old mirror checkpoints migrate to the current bay without discarding earlier chapter work', () => {
  const s = newSession();
  s.travelling = true;
  s.passage.district.stage = 3;
  s.passage.loaded = 2;
  delete s.delivery;
  delete s.passage.district.mirror;
  s.passage.district.people[0].ground = 8;
  const keeper = checkpointStore(
    () => s,
    () => ({ getItem: () => JSON.stringify(s) }),
  );
  const loaded = keeper.readCheckpoint();
  assert.equal(loaded.passage.loaded, 2);
  assert.equal(loaded.passage.district.stage, 3);
  assert.deepEqual(loaded.passage.district.mirror, newHeliostat());
  assert.equal(loaded.passage.district.people[0].ground, 0);
  assert.deepEqual(loaded.delivery, newDelivery());
});
test('the planter cannot be placed through a closed sash and the tag needs both gardeners beside it', () => {
  const d = newDelivery();
  Object.assign(d.seed, { x: -3.75, z: 0.32 });
  deliver(d, neutral, neutral, dt);
  deliver(d, tool, neutral, dt);
  assert.equal(d.phase, 'carry');
  Object.assign(d.seed, { x: 2.14, z: -0.78 });
  deliver(d, neutral, neutral, dt);
  deliver(d, tool, neutral, dt);
  assert.equal(d.phase, 'carry');
  Object.assign(d.fan, { x: 3.99, z: -0.84 });
  for (let i = 0; i < 42; i++) deliver(d, neutral, tool, dt);
  deliver(d, tool, tool, dt);
  assert.equal(d.phase, 'label');
  for (let i = 0; i < 35; i++) deliver(d, tool, { ...tool, x: 1 }, dt);
  assert.equal(d.turn, 0);
  Object.assign(d.fan, { x: 2.96, z: -0.75 });
  for (let i = 0; i < 35; i++) deliver(d, neutral, { ...tool, x: 1 }, dt);
  assert.equal(d.phase, 'label');
  assert.equal(d.turn, 0);
  for (let i = 0; i < 32; i++) deliver(d, tool, { ...tool, x: 1 }, dt);
  assert.equal(d.phase, 'received');
  const end = structuredClone(d);
  deliver(d, neutral, neutral, dt);
  assert.deepEqual(d, end);
});
test('a visible pollen transfer follows a successful impression only', () => {
  const m = newPollinator();
  Object.assign(m, flowerPosition(0, 0));
  fly(m, tool, neutral, dt);
  assert.equal(m.sampledAt, -10);
  for (let i = 0; i < 90 && !m.landed; i++) fly(m, neutral, { ...neutral, jump: true }, dt);
  fly(m, tool, { ...neutral, jump: true }, dt);
  assert.equal(m.sampledAt, m.clock);
  const stamp = m.sampledAt;
  fly(m, tool, { ...neutral, jump: true }, dt);
  assert.equal(m.sampledAt, stamp);
});

test('the six field specimens retain different silhouettes without their pigments or labels', async () => {
  const { donorPlant } = await import('../src/render/donor-flowers.ts');
  const { Matrix4, Vector3 } = await import('three');
  const masks = Array.from({ length: 6 }, (_, i) => {
    const plant = donorPlant(i),
      matrix = new Matrix4(),
      pixels = new Set();
    for (let part = 0; part < plant.count; part++) {
      plant.getMatrixAt(part, matrix);
      const vertices = plant.geometry.attributes.position;
      for (let v = 0; v < vertices.count; v++) {
        const point = new Vector3().fromBufferAttribute(vertices, v).applyMatrix4(matrix);
        pixels.add(Math.round(point.x * 20) + ',' + Math.round((point.y + point.z * 0.25) * 20));
      }
    }
    return pixels;
  });
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < i; j++) {
      const common = [...masks[i]].filter((k) => masks[j].has(k)).length;
      assert.ok(
        common / new Set([...masks[i], ...masks[j]]).size < 0.8,
        'Indistinguishable silhouettes ' + i + ' and ' + j,
      );
    }
});
