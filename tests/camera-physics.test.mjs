import { neighborhood } from '../src/render/neighborhood.ts';
import { renderPixelRatio } from '../src/render/surfaces.ts';
import * as T from 'three';
import { roofKit } from '../src/render/roof-kit.ts';
import { windingHouse } from '../src/render/freight-machines.ts';
import { newMachineRoom } from '../src/campaign/rooftops/machine-room.ts';
import { rideLift } from '../src/campaign/rooftops/freight-machines.ts';
import { machinePilot } from './support/machine-pilot.mjs';
import { roofCameraHeight, meshBounds, followBoom, orbit } from '../src/render/orbit.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { keyLook, rotate } from '../src/input/look.ts';
import { cameraFraction, propFloor, shoulderRadius, walkAgainstSolids } from '../src/core/collision.ts';
import { decks, deckAt, roofSolids, stepDistrict, newDistrict } from '../src/campaign/rooftops/traversal.ts';
import { neutral } from '../src/core/player.ts';
import { newPuzzle, step } from '../src/campaign/bridge/crossing.ts';

test('both players independently orbit, tilt and center on the same keyboard', () => {
  const a = { yaw: 0, pitch: 0 },
    b = { ...a },
    keys = new Set(['KeyE', 'KeyI']);
  keyLook(keys, a, 0, 0.2, 0, 0);
  keyLook(keys, b, 1, 0.2, 0, 0);
  assert.ok(a.yaw > 0);
  assert.equal(a.pitch, 0);
  assert.equal(b.yaw, 0);
  assert.ok(b.pitch > 0);
  rotate(a, 80, 100);
  assert.equal(a.pitch, 0.88);
  keyLook(new Set(['KeyZ']), a, 0, 0.02, 0, 0);
  assert.deepEqual(a, { yaw: 0, pitch: 0 });
  assert.ok(b.pitch > 0);
});
test('a character slides beside the greenhouse and camera sweeps stop before the glass', () => {
  const s = newPuzzle();
  Object.assign(s.seed, { x: 4, z: -1.45 });
  const fan = structuredClone(s.fan);
  for (let i = 0; i < 12; i++) step(s, { ...neutral, x: 1, boost: 2.8 }, neutral, 0.05);
  assert.ok(Math.abs(s.seed.x - (6.12 - 2.25 / 2 - shoulderRadius)) < 1e-6);
  assert.equal(s.seed.z, -1.45);
  assert.deepEqual(s.fan, fan);
  walkAgainstSolids('bridge', s.seed, 6, 0);
  assert.equal(s.seed.z, 0);
  const p = { x: 5.6, y: 0.8, z: 0 };
  const f = cameraFraction('bridge', p, { x: 5.6, y: 0.9, z: -4 });
  assert.ok(f > 0 && f < 0.18);
  assert.equal(cameraFraction('bridge', p, { x: 5.6, y: 0.9, z: 2 }), 1);
  assert.equal(propFloor('shutter', { x: 5, y: 0.31, z: 0.02 }, 0), 0.28);
});
test('a rider inherits the full displacement of a partner-driven gantry', () => {
  const e = newDistrict(),
    list = decks('cart', 0, 0),
    i = list.findIndex((d) => d.kind === 'm');
  assert.ok(i >= 0);
  const p = e.people[0],
    at = deckAt(list[i], i, 0, 0);
  Object.assign(p, { ground: i, launch: i, x: at.x + 0.13, y: at.y });
  for (let t = 0; t < 24; t++) stepDistrict(e, 'cart', neutral, { ...neutral, action: true }, 1 / 30);
  const now = deckAt(list[i], i, e.clock, e.drives[0]);
  assert.ok(Math.abs(p.x - now.x - 0.13) < 1e-8);
  assert.equal(p.y, now.y);
  assert.equal(p.ground, i);
});

test('a mouse drag stays with the selected pane after crossing the divider or releasing outside', async () => {
  const { dragLook } = await import('../src/input/look.ts');
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { value: new EventTarget(), configurable: true });
  try {
    let captured = -1,
      seat;
    const canvas = Object.assign(new EventTarget(), {
      getBoundingClientRect: () => ({ left: 50, width: 800 }),
      setPointerCapture: (id) => {
        captured = id;
      },
      hasPointerCapture: (id) => captured === id,
      releasePointerCapture: () => {
        captured = -1;
      },
    });
    const views = [
      { yaw: 0, pitch: 0 },
      { yaw: 0, pitch: 0 },
    ];
    dragLook(
      canvas,
      views,
      () => true,
      () => seat,
    );
    const send = (type, x, y) =>
      canvas.dispatchEvent(
        Object.assign(new Event(type), { clientX: x, clientY: y, pointerId: 1, button: 0 }),
      );
    send('pointerdown', 550, 200);
    send('pointermove', 130, 220);
    assert.deepEqual(views[0], { yaw: 0, pitch: 0 });
    assert.ok(views[1].yaw > 0);
    const after = { ...views[1] };
    send('pointerup', 130, 220);
    send('pointermove', 600, 300);
    assert.deepEqual(views[1], after);
    seat = 0;
    send('pointerdown', 580, 200);
    send('pointermove', 560, 225);
    assert.ok(views[0].yaw > 0);
    assert.deepEqual(views[1], after);
    window.dispatchEvent(new Event('blur'));
    assert.equal(captured, -1);
  } finally {
    if (original) Object.defineProperty(globalThis, 'window', original);
    else delete globalThis.window;
  }
});

test('both pairs of boots and the camera collider follow the flexing pane before it breaks', () => {
  const district = newDistrict();
  const rows = district.people.map((_, side) => decks('bridge', 0, side));
  const indices = rows.map((row) => row.findIndex((tile) => tile.kind === 'b'));
  for (const [side, p] of district.people.entries()) {
    const i = indices[side],
      glass = rows[side][i];
    Object.assign(p, { ground: i, launch: i, x: glass.x, y: glass.y });
  }
  for (let tick = 0; tick < 12; tick++) stepDistrict(district, 'bridge', neutral, neutral, 1 / 30);
  district.people.forEach((p, i) => {
    const row = rows[i],
      tile = row[indices[i]],
      at = deckAt(tile, indices[i], district.clock, 0, p.wear);
    assert.ok(at.y < tile.y);
    assert.equal(p.y, at.y);
    const shape = roofSolids(row, p.x, district.clock, 0, 0, 0, p.broken, p);
    assert.equal(propFloor(shape, p, -Infinity), p.y);
  });
});

test('the roof camera shows the jump arc and settles on the landing independently in each pane', () => {
  const cameras = [roofCameraHeight(), roofCameraHeight()],
    dt = 1 / 60;
  const p = { y: 0, ground: 0, falls: 0 },
    other = { y: 2.3, ground: 2, falls: 0 };
  assert.equal(cameras[0](p, dt), 0);
  let apexEye = 0,
    peak = 0,
    lastAirHeight = 0;
  for (let j = 0; j <= 48; j++) {
    const t = j * dt;
    Object.assign(p, { y: Math.max(0, 5.25 * t - 6.5 * t * t), ground: -1 });
    const y = cameras[0](p, dt);
    apexEye = Math.max(apexEye, y);
    peak = Math.max(peak, p.y);
    lastAirHeight = y;
    assert.equal(cameras[1](other, dt), 2.3);
  }
  assert.ok(peak > 1 && apexEye < peak * 0.45 && apexEye > 0.1);
  p.ground = 1;
  p.y = 0;
  const contact = cameras[0](p, dt);
  assert.ok(contact <= lastAirHeight && lastAirHeight - contact < 0.08);
  for (let j = 0; j < 45; j++) cameras[0](p, dt);
  assert.ok(cameras[0](p, dt) < 0.002);
  Object.assign(p, { y: 2, falls: 1 });
  assert.equal(cameras[0](p, dt), 2);
});
test('a brief rooftop center tap eases home; either seat can interrupt it with a fresh look', () => {
  for (const seat of [0, 1]) {
    const view = { yaw: 0.62, pitch: 0.18 },
      other = { yaw: -0.4, pitch: 0 };
    const dt = 1 / 60;
    keyLook(new Set(seat ? [] : ['KeyZ']), view, seat, dt, 0, 0, seat === 1, true);
    assert.ok(view.yaw < 0.62 && view.yaw > 0.45 && view.pitch > 0);
    const afterTap = view.yaw;
    keyLook(new Set(), view, seat, dt, 0, 0, false, true);
    assert.ok(view.yaw < afterTap);
    const beforeTurn = view.yaw;
    keyLook(new Set(), view, seat, dt, 1, 0, false, true);
    assert.ok(view.yaw > beforeTurn);
    const manual = view.yaw;
    keyLook(new Set(), view, seat, dt, 0, 0, false, true);
    assert.equal(view.yaw, manual);
    keyLook(new Set(), view, seat, dt, 0, 0, true, true);
    for (let i = 0; i < 50; i++) keyLook(new Set(), view, seat, dt, 0, 0, false, true);
    assert.deepEqual(view, { yaw: 0, pitch: 0 });
    assert.deepEqual(other, { yaw: -0.4, pitch: 0 });
  }
});

test('recentering from behind a gardener has a bounded angular speed at different frame rates', () => {
  for (const hz of [20, 30, 60, 120]) {
    const view = { yaw: Math.PI - 0.03, pitch: 0.68 },
      dt = 1 / hz;
    for (let n = 0; n < 2 * hz; n++) {
      const old = { ...view };
      keyLook(new Set(), view, 1, dt, 0, 0, n === 0, true);
      assert.ok(Math.hypot(old.yaw - view.yaw, old.pitch - view.pitch) <= 4.5 * dt + 1e-8);
    }
    assert.deepEqual(view, { yaw: 0, pitch: 0 });
  }
});

test('the winding house cameras keep a three-quarter view as all four pin racks extend', () => {
  const kit = roofKit({ silk: null, iron: {} });
  const room = newMachineRoom(),
    root = new T.Group(),
    obstacles = [],
    boots = [];
  const view = windingHouse({
    ...kit,
    root,
    roof() {},
    prop() {},
    beam() {},
    tag() {
      return new T.Sprite();
    },
    block(o) {
      obstacles.push(o);
      return o;
    },
    pose(i, x, y, z) {
      boots[i] = new T.Vector3(x, y + 0.05, z);
    },
  });
  const booms = [followBoom(), followBoom()],
    dt = 1 / 60;
  const cameras = [0, 1].map(() => new T.PerspectiveCamera(42, 8 / 9, 0.08, 220));
  for (let frame = 0; frame < 1800 && room.gears.done < 4; frame++) {
    rideLift(room.gears, ...machinePilot(room, 'gears'), dt);
    const shots = view(room, frame * dt, dt),
      solids = obstacles.map(meshBounds);
    shots.forEach(([x, y, z, range, rise, offset], i) => {
      const camera = cameras[i],
        focus = new T.Vector3(x, y, z);
      camera.position.set(x + offset, y + rise, z + range);
      orbit(camera, x, y, z, { yaw: i ? 0.25 : -0.25, pitch: 0 });
      booms[i](camera, focus, solids, dt);
      camera.updateMatrixWorld();
      const pitch = Math.asin(-camera.getWorldDirection(new T.Vector3()).y);
      assert.ok(pitch < Math.PI / 4, 'camera tipped over the shelf on pin ' + room.gears.done);
      const foot = boots[i].clone().project(camera);
      assert.ok(Math.abs(foot.x) < 0.95 && Math.abs(foot.y) < 0.95);
    });
  }
  assert.equal(room.gears.done, 4);
});

test('split views resolve native display pixels within one shared 4K drawing budget', () => {
  for (const [w, h, dpr, width, height] of [
    [1280, 720, 2, 2560, 1440],
    [1920, 1080, 2, 3840, 2160],
    [3840, 2160, 2, 3840, 2160],
    [1920, 1080, 1, 1920, 1080],
  ]) {
    const ratio = renderPixelRatio(w, h, dpr);
    assert.deepEqual([w * ratio, h * ratio], [width, height]);
  }
});


test('wide field cameras cannot carry the nearby rooftops through the moth beds or rail yard', () => {
  const scene = new T.Scene();
  const weather = neighborhood(scene, { midground: new T.Texture(), palmHouse: new T.Texture() }, true);
  const backdrop = scene.children[0];
  const visibleRadii = () => {
    const radii = [];
    backdrop.traverseVisible(part => {
      if (part.geometry?.type === 'SphereGeometry' || part.geometry?.type === 'CylinderGeometry')
        radii.push((part.geometry.parameters.radius || part.geometry.parameters.radiusTop) * part.scale.x);
    });
    return radii;
  };
  const origin = new T.Vector3(0, 3, 0);
  weather(0, origin, 0, false, 1 / 30);
  const room = visibleRadii();
  assert.equal(room.length, 2);
  for (const field of ['bridge', 'cart']) {
    for (const eye of [[0, 9, 12], [27, 6, -19], [0, 94, 9]]) {
      origin.set(...eye);
      weather(8, origin, 0, false, 1 / 30, field);
      const radii = visibleRadii();
      assert.equal(radii.length, 1);
      // Even the opposite corner of the 68 × 65 m garden lies inside the panorama.
      assert.ok(radii[0] > Math.hypot(34 + Math.abs(origin.x), origin.y, 32.5 + Math.abs(origin.z)));
      assert.ok(backdrop.position.equals(origin));
    }
  }
  weather(9, origin, 0, false, 1 / 30);
  assert.deepEqual(visibleRadii(), room);
});

test('the rooftop painting depth-tests behind solid decks beyond the parallax ring', () => {
  const scene = new T.Scene();
  neighborhood(scene, { midground: new T.Texture() }, false);
  const ring = scene.children[0].children.find(part => part.geometry.type === 'CylinderGeometry');
  const shader = { ...T.ShaderLib.basic, uniforms: {} };
  ring.material.onBeforeCompile(shader);
  assert.match(shader.vertexShader, /#include <project_vertex>\s*gl_Position.z = gl_Position.w;/);
  assert.equal(ring.material.depthTest, true);
  assert.equal(ring.material.depthWrite, false);
  assert.equal(ring.material.depthFunc, T.LessEqualDepth);
});
