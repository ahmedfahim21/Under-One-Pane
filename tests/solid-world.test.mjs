import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { newPuzzle, step, bridgeSolids, vinePoint } from '../src/campaign/bridge/crossing.ts';
import { newCartRun, freightSolids, stepCart } from '../src/campaign/freight/railway.ts';
import { newShutterRun, shutterSolids, stepShutter } from '../src/campaign/shutter/footholds.ts';
import { newDistrict, stepDistrict, roofHalfDepth } from '../src/campaign/rooftops/traversal.ts';
import {
  cameraFraction,
  ceiling,
  gardenerContact,
  radius,
  walkAgainstSolids,
} from '../src/core/collision.ts';
import { prop } from '../src/core/solid.ts';
import { footsteps } from '../src/audio/movement.ts';
import { neutral } from '../src/core/player.ts';
const press = (patch) => ({ ...neutral, ...patch });
const crosses = (p, b) =>
  p.y < b.top - 0.002 &&
  p.y + 1.12 > b.bottom + 0.002 &&
  b.faces.every((f) => p.x * f.x + p.z * f.z < f.limit + radius - 0.002);
const gather = [
  ['root-planter', -3.6, 0, -0.85, 0],
  ['bridge-latch', 3.09, 0, -0.38, -Math.PI / 6],
  ['roof-vent', -6.22, 0, 2.45, Math.PI / 8],
  ['maintenance-cart', -6.3, 0, -2.33, Math.PI / 5],
  ['cart', -6.25, 0.018, 0, -0.1],
  ['cart-switch', 0.21, 0, -1.3, -0.35],
  ['vine-bumper', -0.38, 0, -1.55, 0],
  ['station-door', 7.68, 0, -1.74, 0],
  ['track-sign', -5.28, 0.75, -2.47, 0.16],
  ['wind-spinner', 6.39, 0, -2.41, 0],
  ['shutter-slats', 1.6, 1.9, -1.4, 0],
  ['vine-step', -1.18, 0.76, -0.65, 0],
  ['shutter-crank', -4.53, 0, 1.04, 0.9],
];
test('collision profiles reproduce from shipping mesh geometry', () => {
  execFileSync(process.execPath, [
    fileURLToPath(new URL('../scripts/bake-colliders.mjs', import.meta.url)),
    '--check',
  ]);
});
for (const args of gather)
  test(args[0] + ' stops fast approaches from every octant and recovers an embedded save', () => {
    const [id, x, y, z, yaw] = args,
      solids = prop(id, x, y, z, yaw);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4,
        dx = Math.cos(a),
        dz = Math.sin(a),
        p = { x: x + 2 * dx, z: z + 2 * dz, y };
      walkAgainstSolids(solids, p, x - 2 * dx, z - 2 * dz);
      const axial = (p.x - x) * dx + (p.z - z) * dz,
        lateral = Math.abs((p.z - z) * dx - (p.x - x) * dz);
      // An angled surface may slide the body past the center plane, outside the hull.
      assert.ok(axial > 0 || lateral > radius, id + ' tunneled straight through its footprint');
      assert.ok(!solids.some((b) => crosses(p, b)), id + ' remained embedded');
    }
    const p = { x, y, z };
    walkAgainstSolids(solids, p, x, z);
    assert.ok(!solids.some((b) => crosses(p, b)));
  });
test('the growing, bending and flat stem each occupy space at the rendered curve', () => {
  for (const [growth, bend, t] of [
    [0.35, 0, 0.5],
    [1, 0.43, 0.62],
    [1, 1, 0.5],
  ]) {
    const s = Object.assign(newPuzzle(), { growth, bend });
    const solid = bridgeSolids(s),
      at = vinePoint(s, t),
      p = { x: at.x, y: at.y - 0.35, z: at.z + 2 };
    walkAgainstSolids(solid, p, at.x, at.z - 2);
    assert.ok(p.z >= at.z + 0.43);
    assert.ok(cameraFraction(solid, { ...at, z: at.z + 2 }, { ...at, z: at.z - 2 }) < 0.6);
  }
  const s = newPuzzle(),
    at = vinePoint({ growth: 1, bend: 0.43 }, 0.62),
    p = { x: at.x, y: at.y - 0.35, z: at.z + 2 };
  walkAgainstSolids(bridgeSolids(s), p, at.x, at.z - 2);
  assert.equal(p.z, at.z - 2);
});
test('both gardeners stop at the upright vine under sustained repeated dashes', () => {
  for (const side of ['seed', 'fan']) {
    const s = Object.assign(newPuzzle(), { growth: 1 });
    Object.assign(s[side], { x: -3.4, z: 0 });
    for (let i = 0; i < 90; i++)
      step(
        s,
        ...(side === 'seed'
          ? [press({ x: 1, boost: 2.8 }), neutral]
          : [neutral, press({ x: 1, boost: 2.8 })]),
        0.05,
      );
    assert.ok(s[side].x < -2.9);
    assert.equal(s[side].rescues, 0);
  }
});
test('a jumping gardener hits the underside of the latch deck; a grown foothold catches a descending gardener', () => {
  const s = newShutterRun();
  Object.assign(s.seed, { x: 1.62, z: -0.56, y: 0 });
  let apex = 0;
  for (let i = 0; i < 60; i++) {
    stepShutter(s, press({ jump: i < 7 }), neutral, 1 / 60);
    apex = Math.max(apex, s.seed.y);
  }
  assert.ok(apex > 0.35 && apex <= 0.421);
  s.grown = 1;
  Object.assign(s.seed, { x: -2.54, z: -0.65, y: 1.9, velocity: -0.1 });
  for (let i = 0; i < 70; i++) stepShutter(s, neutral, neutral, 1 / 60);
  assert.ok(Math.abs(s.seed.y - 0.56) < 1e-6);
  assert.equal(ceiling(shutterSolids(s), { x: -6, y: 0, z: 0 }, 1), 1);
});
test('moving freight pushes an idle gardener clear and mounted boots rest on the running board', () => {
  const s = newCartRun();
  s.fanAboard = true;
  Object.assign(s, { x: -4.6, z: -0.62, planted: [true, false, false] });
  Object.assign(s.seed, { x: -3.1, z: -0.5 });
  for (let i = 0; i < 35; i++) stepCart(s, neutral, press({ action: true }), 1 / 60);
  assert.ok(s.seed.x > -3.01 || Math.abs(s.seed.z + 0.5) > 0.05);
  assert.equal(s.fan.z, s.z + 0.75);
  assert.equal(s.fan.y, 0.41);
  assert.ok(!freightSolids(s).some((b) => crosses(s.seed, b)));
});
test('opposing dashes preserve body ordering; a braced partner holds the station', () => {
  const oldA = { x: -0.35, z: 0, y: 0 },
    oldB = { x: 0.35, z: 0, y: 0 };
  const a = { ...oldA, x: 0.12 },
    b = { ...oldB, x: -0.12 };
  gardenerContact([], a, b, oldA, oldB);
  assert.ok(b.x - a.x >= 2 * radius - 1e-7);
  const fixed = { x: 0, y: 0, z: 0 },
    other = { x: -0.1, y: 0, z: 0 };
  gardenerContact([], other, fixed, oldA, fixed, true);
  assert.deepEqual(fixed, { x: 0, y: 0, z: 0 });
  assert.ok(other.x <= -0.38);
});
test('rooftop depth movement, partner aim, side falls and belay recovery use physical deck depth', () => {
  const e = newDistrict(),
    p = e.people[0];
  for (let i = 0; i < 10; i++) stepDistrict(e, 'cart', press({ z: 1 }), neutral, 1 / 60);
  assert.ok(p.z > 0.55 && p.z < roofHalfDepth);
  assert.equal(p.ground, 0);
  assert.ok(p.moving);
  const z = p.z;
  for (let i = 0; i < 5; i++) stepDistrict(e, 'cart', press({ action: true, toolZ: 1 }), neutral, 1 / 60);
  assert.equal(p.z, z);
  assert.equal(e.support[1], -1);
  for (let i = 0; i < 130 && !p.falls; i++) stepDistrict(e, 'cart', press({ z: 1 }), neutral, 1 / 60);
  assert.equal(p.falls, 1);
  assert.equal(p.z, 0);
  assert.equal(p.ground, 0);
});
test('footfalls follow distance and surface, landing fires once, and an idle body stays quiet', () => {
  const f = footsteps(),
    p = { x: 0, y: 0, z: 0, moving: true, ground: true, velocity: 0, falls: 0, dash: false };
  assert.deepEqual(f({ ...p }, 'metal'), []);
  assert.deepEqual(f({ ...p, x: 0.88 }, 'metal'), ['step-metal']);
  assert.deepEqual(f({ ...p, x: 0.88 }, 'metal'), []);
  assert.deepEqual(f({ ...p, x: 0.88, velocity: 4, ground: false }, 'metal'), ['jump']);
  assert.deepEqual(f({ ...p, x: 0.88, velocity: -3, ground: false }, 'metal'), []);
  assert.deepEqual(f({ ...p, x: 0.88 }, 'metal'), ['land']);
});

test('a drop calls once before rescue, while a hard landing plays its own cue', () => {
  const tracking = footsteps();
  const foot = { x: 0, y: 0, z: 0, moving: false, ground: true, velocity: 0, falls: 0, dash: false };
  tracking(foot, 'slate');
  assert.deepEqual(tracking({ ...foot, y: -0.7, ground: false, velocity: -4.2 }, 'slate'), []);
  assert.deepEqual(tracking({ ...foot, y: -1.7, ground: false, velocity: -6.2 }, 'slate'), ['fall-start']);
  assert.deepEqual(tracking({ ...foot, y: -2.8, ground: false, velocity: -7 }, 'slate'), []);
  assert.deepEqual(tracking({ ...foot, falls: 1 }, 'slate'), ['fall-retrieve']);
  assert.deepEqual(tracking({ ...foot, falls: 1, y: 0.15, ground: false, velocity: -6.3 }, 'slate'), []);
  assert.deepEqual(tracking({ ...foot, falls: 1 }, 'slate'), ['land', 'land-hard']);
  assert.deepEqual(tracking({ ...foot, falls: 1 }, 'slate'), []);
  assert.deepEqual(tracking({ ...foot, falls: 2 }, 'slate'), ['fall-start', 'fall-retrieve']);
});
