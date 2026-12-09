import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { copyRig, gait, gardener } from '../src/render/actors.ts';
import { poseArms } from '../src/render/gardener-arms.ts';
import { carriedPlanterPosition } from '../src/render/fourth-floor.ts';

import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';

import { roofKit } from '../src/render/roof-kit.ts';
import { roofGallery } from '../src/render/roof-gallery.ts';
import { decks, newDistrict } from '../src/campaign/rooftops/traversal.ts';

for (const chapter of ['bridge', 'cart', 'shutter']) {
  test(chapter + ' rooftop renders independent steps, air poses and planted feet for both gardeners', () => {
    const players = ['Ivo', 'Nell'].map((name) => {
      const model = new T.Group();
      model.name = name;
      model.add(new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial()));
      return gardener(model, new T.Group());
    });
    const building = new T.Group(),
      wheel = new T.Group();
    wheel.name = 'Governor';
    building.add(wheel);
    const models = {
      fernery: building,
      derrick: building,
      regulator: building,
      pane: new T.Group(),
      lantern: new T.Group(),
    };
    const gallery = roofGallery(new T.Scene(), { ...roofKit({ iron: {} }), letter() {} }, models, players);
    const district = newDistrict(),
      dt = 1 / 60;
    const skins = ['Ivo', 'Nell'].map((name) => {
      const model = gallery.root.getObjectByName(name);
      const shader = { vertexShader: '#include <begin_vertex>', uniforms: {} };
      model.children[0].material.onBeforeCompile(shader, {});
      return { pose: shader.uniforms, rig: model.parent.parent };
    });
    gallery.update(chapter, district, dt);
    for (const i of [0, 1]) {
      const moving = district.people[i],
        partner = skins[1 - i].pose;
      moving.moving = true;
      const phase = skins[i].pose.phase.value;
      for (let t = 0; t < 30; t++) {
        moving.x += 0.04;
        moving.z += 0.02;
        district.elapsed += dt;
        gallery.update(chapter, district, dt);
      }
      const skin = skins[i];
      assert.ok(skin.pose.stride.value > 0.95);
      assert.ok(skin.pose.phase.value > phase + 3);
      assert.ok(partner.stride.value < 0.01);
      assert.equal(skin.rig.position.x, moving.x);
      moving.vy = 3;
      gallery.update(chapter, district, dt);
      assert.equal(skin.pose.airborne.value, 1);
      moving.vy = 0;
      for (let t = 0; t < 30; t++) gallery.update(chapter, district, dt);
      assert.ok(skin.pose.stride.value < 0.01, 'pushing into a wall must settle both feet');
      assert.equal(skin.pose.airborne.value, 0);
      moving.moving = false;
      gallery.face(i, i === 0 ? -6 : 6);
      for (const actor of skins) assert.equal(actor.rig.visible, true);
    }
  });
}

// Use the indexed vertices from the shipping GLBs. Node has no image decoder, so these
// geometry checks omit the material references; the browser run renders the original textures.
async function geometryModel(name) {
  const glb = await readFile(
    new URL('../assets/models/stormglass-' + name + '.glb', import.meta.url),
  );
  const end = 20 + glb.readUInt32LE(12),
    doc = JSON.parse(glb.toString('utf8', 20, end));
  for (const mesh of doc.meshes) for (const primitive of mesh.primitives) delete primitive.material;
  delete doc.images;
  delete doc.textures;
  delete doc.materials;
  const json = Buffer.from(JSON.stringify(doc)),
    padding = (json.length + 3) & ~3;
  const binary = Buffer.alloc(20 + padding + glb.length - end, 32);
  glb.copy(binary, 0, 0, 20);
  binary.writeUInt32LE(binary.length, 8);
  binary.writeUInt32LE(padding, 12);
  json.copy(binary, 20);
  glb.copy(binary, 20 + padding, end);
  const { scene } = await new GLTFLoader().parseAsync(
    binary.buffer.slice(binary.byteOffset, binary.byteOffset + binary.length),
    '',
  );
  return scene;
}
async function character(colour) {
  return gardener(await geometryModel(colour + '-gardener'), new T.Group());
}
for (const colour of ['orange', 'teal']) {
  test(colour + ' shipped boots alternate support, tuck at the apex and extend before landing', async () => {
    const source = await character(colour),
      actor = copyRig(source, new T.Group()),
      mesh = actor.legs[0];
    const pos = mesh.geometry.attributes.position,
      soles = [[], []];
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) < 0.028) soles[Number(pos.getZ(i) > 0)].push(i);
    const q = new T.Vector3();
    const pose = () =>
      soles.map((ids) => {
        assert.ok(ids.length > 10);
        let floor = Infinity,
          x = 0;
        for (const i of ids) {
          mesh.getVertexPosition(i, q);
          floor = Math.min(floor, q.y);
          x += q.x;
        }
        return { floor, x: x / ids.length };
      });
    actor.prop.visible = false;
    const frames = [];
    for (let i = 0; i < 90; i++) {
      gait(actor, 3, 0, false, 1 / 60);
      if (i > 30) frames.push(pose());
    }
    for (let i = 0; i < 2; i++) {
      assert.ok(Math.max(...frames.map((p) => p[i].x)) - Math.min(...frames.map((p) => p[i].x)) > 0.25);
      assert.ok(frames.some((p) => p[i].floor > 0.07 && p[1 - i].floor < 0.012));
    }
    for (let i = 0; i < 16; i++) gait(actor, 0, 3, false, 1 / 60, true);
    for (let i = 0; i < 14; i++) gait(actor, 0, 0, false, 1 / 60, true);
    const apex = pose();
    assert.ok(Math.min(...apex.map((p) => p.floor)) > 0.12);
    for (let i = 0; i < 12; i++) gait(actor, 0, -4, false, 1 / 60, true);
    assert.ok(Math.min(...pose().map((p) => p.floor)) < 0.025);
    for (let i = 0; i < 60; i++) gait(actor, 0, 0, false, 1 / 60, false);
    assert.ok(pose().every((p) => p.floor < 0.003));
    assert.ok(source.legs[0].morphTargetInfluences.every((w) => w === 0));
  });
  test(colour + ' fingers and cuff stay together throughout working and carrying poses', async () => {
    const actor = await character(colour),
      mesh = actor.legs[0],
      base = mesh.geometry.attributes.position;
    const q = new T.Vector3(),
      r = new T.Vector3();
    for (const side of [-1, 1]) {
      const ids = [];
      for (let i = 0; i < base.count; i++)
        if (side * base.getZ(i) > (colour === 'orange' ? 0.339 : 0.251)) ids.push(i);
      assert.ok(ids.length > 10);
      for (const [phase, stride, tool, carry] of [
        [0, 0, 0, false],
        [Math.PI / 2, 1, 0, false],
        [0, 0, 1, false],
        [0, 0, 0, true],
      ]) {
        poseArms(actor.legs, phase, stride, tool, false, carry);
        for (let i = 0; i < ids.length - 1; i += 7) {
          const a = ids[i],
            b = ids[(i + 23) % ids.length];
          const initial = q.fromBufferAttribute(base, a).distanceTo(r.fromBufferAttribute(base, b));
          const actual = mesh.getVertexPosition(a, q).distanceTo(mesh.getVertexPosition(b, r));
          assert.ok(Math.abs(actual - initial) < 0.003, 'rigid hand segment changed length');
        }
      }
    }
  });
}
test('the carried ceramic rim clears the torso in every rendered heading', () => {
  const rig = new T.Group();
  rig.position.set(2, 0.2, -3);
  for (let i = 0; i < 32; i++) {
    rig.rotation.y = (i * Math.PI) / 16;
    const pot = carriedPlanterPosition(rig).clone();
    const local = rig.worldToLocal(pot);
    assert.ok(Math.abs(local.x) < 1e-9);
    assert.ok(local.z - 0.315 * 0.85 > 0.22);
    assert.ok(Math.abs(local.y - 0.385) < 1e-9);
  }
});

test('gallery glazing stays on the piers below both deck routes as the platform pool scrolls', async () => {
  async function groundProp(name, width) {
    const model = await geometryModel(name);
    const bounds = new T.Box3().setFromObject(model);
    const size = bounds.getSize(new T.Vector3());
    model.position.sub(bounds.getCenter(new T.Vector3()));
    model.position.y += size.y / 2;
    const mount = new T.Group();
    mount.name = name;
    mount.add(model);
    mount.scale.setScalar(width / Math.max(size.x, size.z));
    return mount;
  }
  const building = new T.Group();
  building.add(Object.assign(new T.Group(), { name: 'Governor' }));
  const kit = roofKit({ iron: {} });
  const players = await Promise.all(['orange', 'teal'].map(character));
  const models = {
    fernery: building, derrick: building, regulator: building,
    pane: await groundProp('arched-grid-panel', 2.2),
    lantern: await groundProp('caged-globe-lantern', 0.42),
  };
  const gallery = roofGallery(new T.Scene(), { ...kit, letter() {} }, models, players);
  const state = newDistrict();
  function inspect(chapter, stage, indices) {
    state.stage = stage;
    indices.forEach((index, side) => {
      state.people[side].x = decks(chapter, stage, side)[index].x;
    });
    gallery.update(chapter, state, 1 / 60);
    gallery.root.updateMatrixWorld(true);
    for (const side of [0, 1]) {
      const lane = side ? -3.05 : 3.05;
      gallery.face(side, lane, false);
      let seen = 0;
      gallery.root.traverseVisible((part) => {
        if (part.name !== models.pane.name) return;
        const pane = new T.Box3().setFromObject(part);
        if (Math.abs(pane.getCenter(new T.Vector3()).z - lane) > 2) return;
        const facade = part.parent;
        const lamp = new T.Box3().setFromObject(facade.getObjectByName(models.lantern.name));
        const wallMesh = facade.parent.children.find((child) => child.material === kit.mats.brick);
        assert.ok(wallMesh, 'each pane needs a supporting brick pier');
        const wall = new T.Box3().setFromObject(wallMesh);
        const cap = new T.Box3().setFromObject(facade.parent.children.find((child) => child.material === kit.mats.iron));
        assert.ok(pane.min.x < wall.min.x && pane.max.x >= wall.min.x, 'frame meets the approach face');
        for (const piece of [pane, lamp]) {
          assert.ok(piece.min.z > wall.min.z && piece.max.z < wall.max.z);
          assert.ok(piece.min.y > wall.min.y && piece.max.y < cap.min.y, 'all glazing clears the deck and its coping');
        }
        assert.ok(lamp.min.y > pane.max.y);
        seen++;
      });
      if (chapter === 'bridge') assert.ok(seen > 0, 'both routes retain their windows');
      else assert.equal(seen, 0, 'reused slots hide greenhouse glazing in other chapters');
    }
  }
  inspect('bridge', 0, [0, 0]);
  inspect('bridge', 2, [14, 9]);
  inspect('cart', 0, [0, 0]);
  inspect('bridge', 0, [0, 0]);
});

test('both rooftop signal globes cap their posts and meet their mounting collars', () => {
  const kit = roofKit({ iron: {} });
  const gallery = roofGallery(new T.Scene(), kit, { pane: new T.Group(), lantern: new T.Group() }, []);
  const colours = new Set();
  gallery.root.updateMatrixWorld(true);
  gallery.root.traverse((signal) => {
    if (signal.name !== 'Deck signal') return;
    const globe = signal.children.find((part) => part.geometry.type === 'SphereGeometry');
    const glass = new T.Box3().setFromObject(globe);
    colours.add(globe.material);
    const hardware = signal.children.filter((part) => part !== globe);
    const bounds = hardware.map((part) => new T.Box3().setFromObject(part));
    assert.equal(Math.min(...bounds.map((part) => part.min.y)), 0, 'base meets the decking');
    const socketTop = Math.max(...bounds.map((part) => part.max.y));
    assert.ok(socketTop > glass.min.y && socketTop < globe.position.y, 'socket grips the bottom of the globe');
    for (const part of hardware) {
      assert.equal(part.position.x, globe.position.x);
      assert.equal(part.position.z, globe.position.z);
    }
  });
  assert.deepEqual(colours, new Set([kit.mats.blue, kit.mats.copper]));
});
