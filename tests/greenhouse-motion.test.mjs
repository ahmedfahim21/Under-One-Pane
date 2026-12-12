import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { lampRainAmount } from '../src/render/bridge.ts';
import { livingSpan } from '../src/render/living-span.ts';
import { newPuzzle, vinePoint, stemCount, stemRadius, stemWidthScale } from '../src/campaign/bridge/crossing.ts';
import { bridgeLeafGeometry, openBridgeLeaf } from '../src/render/garden.ts';
import { mothWingbeat, silkWings } from '../src/render/silk-moth.ts';

test('flowers mark a supported crossing and the stem follows its collision spine', () => {
  const s = newPuzzle();
  const span = livingSpan(new T.Group());
  span.update(s, 0, .016, 0);
  assert.equal(span.root.visible, false);
  s.growth = 1;
  span.update(s, 1, .016, 0);
  assert.equal(span.root.visible, true);
  assert.equal(span.petals.visible, false);
  s.bend = 1;
  s.blowing = true;
  span.update(s, 2, 1, 1);
  assert.equal(span.petals.visible, true);
  const points = span.stem.geometry.getAttribute('position');
  assert.ok(points.array.every(Number.isFinite));
  const sides = points.count / (stemCount + 1);
  for (let i = 0; i <= stemCount; i++) {
    const p = vinePoint(s, i / stemCount);
    assert.ok(Math.abs(points.getY(i * sides) - p.y - stemRadius * 1.12) < .03);
    assert.ok(Math.abs(points.getZ(i * sides + sides / 4) - p.z - stemRadius * stemWidthScale) < .04);
  }
  const revision = points.version;
  s.blowing = false;
  span.update(s, 3, .016, 0);
  assert.equal(span.petals.visible, false);
  s.latched = true;
  span.update(s, 4, 1, 0);
  assert.equal(span.petals.visible, true);
  assert.equal(points.version, revision);
});

test('vine leaves open from root to tip and turn in the fan without moving their attachment points', () => {
  const near = new T.Mesh(bridgeLeafGeometry()), far = new T.Object3D();
  near.position.set(-1.7, .23, .25);
  const anchor = near.position.clone();
  openBridgeLeaf(near, .2, 1, .28, 0, 2);
  openBridgeLeaf(far, .85, -1, .28, 0, 2);
  assert.equal(near.visible, true);
  assert.equal(far.visible, false);
  const bud = near.scale.z;
  openBridgeLeaf(near, .2, 1, 1, 0, 2);
  assert.ok(bud > 0 && bud < near.scale.z);
  assert.deepEqual(near.scale.toArray(), [1, 1, 1]);
  const before = near.localToWorld(new T.Vector3(0, 0, .58));
  openBridgeLeaf(near, .2, 1, 1, 1, 2);
  assert.ok(near.localToWorld(new T.Vector3(0, 0, .58)).x > before.x + .17);
  assert.deepEqual(near.localToWorld(new T.Vector3()), anchor);
  assert.deepEqual(near.scale.toArray(), [1, 1, 1]);
});

test('moth wings flex at the tips, retain a fixed root, and fold together under braking', () => {
  const moth = new T.Group();
  const pose = silkWings(moth, {
    group(parent) { const g = new T.Group(); parent.add(g); return g; },
    mats: { silk: new T.MeshStandardMaterial() },
  });
  const stroke = mothWingbeat();
  let last = stroke(0, 0, false, false);
  for (let i = 0; i < 600; i++) {
    const next = stroke(1 / 60, i % 2 ? 5.7 : 0, false, false);
    assert.ok(Math.abs(next.angle - last.angle) < .12);
    last = next;
  }
  for (let i = 0; i < 90; i++) last = stroke(1 / 60, 0, true, true);
  assert.ok(last.angle > 1 && Math.abs(last.flex) < .001);
  pose(last.angle, last.flex);
  assert.equal(moth.children[0].rotation.z, -moth.children[1].rotation.z);
  for (const wing of moth.children) {
    const surface = wing.children[0], flex = surface.geometry.morphAttributes.position[0];
    assert.equal(surface.morphTargetInfluences[0], last.flex);
    let tip = 0;
    for (let i = 0; i < flex.count; i++) {
      if (Math.abs(surface.geometry.attributes.position.getX(i)) < .04) assert.equal(flex.getY(i), 0);
      tip = Math.max(tip, flex.getY(i));
    }
    assert.ok(tip > .29);
  }
});


test('only rain within a hanging lantern’s pool picks up its amber colour', () => {
  const centers = [new T.Vector3(-4, 3, -3.5), new T.Vector3(2, 3, -3.5)];
  assert.equal(lampRainAmount(-4, 3, -3.5, centers), 1);
  assert.equal(lampRainAmount(2, 3, -3.5, centers), 1);
  assert.equal(lampRainAmount(-1, 3, -3.5, centers), 0);
  assert.equal(lampRainAmount(-4, 3, 0, centers), 0);
  const edge = lampRainAmount(-4, 4, -3.5, centers);
  assert.ok(edge > 0 && edge < 1);
});
