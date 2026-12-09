import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { nurseryPlanting, vergePlanting } from '../src/render/field-planting.ts';
import { railClearance } from '../src/render/yard-ground.ts';
import { lupinPlant } from '../src/render/lupin.ts';
import { species } from '../src/campaign/expeditions/pollinator.ts';

test('the planted drifts leave six flight approaches, the seed press and the rails clear', () => {
  const nursery = nurseryPlanting(), verge = vergePlanting();
  assert.ok(nursery.length > 100 && verge.length > 50);
  for (const { x, z, span } of nursery) {
    assert.ok(Math.hypot(x, z) - span > 3.5);
    for (const f of species) {
      const t = Math.min(1, Math.max(0, (x * f.x + z * f.z) / (f.x ** 2 + f.z ** 2)));
      assert.ok(Math.hypot(x - t * f.x, z - t * f.z) - span > .65);
    }
  }
  for (const { x, z, span } of verge) assert.ok(railClearance(x, z) - span > 1.3);
});

test('the purple specimen has folded, pigmented petals and stays within its landing bed', () => {
  const plant = lupinPlant(), second = lupinPlant();
  assert.equal(plant.geometry, second.geometry);
  const box = new T.Box3().setFromObject(plant);
  assert.ok(box.min.y >= -.035 && box.max.y > 2 && box.max.y < 2.2);
  assert.ok(box.min.x > -1.2 && box.max.x < 1.2);
  const geometry = plant.geometry;
  for (const attribute of ['position', 'color', 'normal']) {
    const array = geometry.getAttribute(attribute).array;
    assert.ok(array.every(Number.isFinite));
  }
  assert.equal(plant.material.vertexColors, true);
});
