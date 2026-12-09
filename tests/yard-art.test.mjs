import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { roofKit } from '../src/render/roof-kit.ts';
import { yardWorks } from '../src/render/yard-works.ts';
import { inspectionYard } from '../src/render/inspection-yard.ts';
import { railClearance } from '../src/render/yard-ground.ts';
import { lines, junctions } from '../src/campaign/expeditions/rail-grid.ts';
test('every work island clears both running boards on all 21 rails and stays off the overhead chart', () => {
  const works = yardWorks(new T.Group(), roofKit({ iron: {} }));
  assert.equal(works.lots.length, 8);
  for (const lot of works.lots) {
    const bounds = new T.Box3().setFromObject(lot);
    for (let i = 0; i <= 24; i++)
      for (let j = 0; j <= 24; j++) {
        const x = T.MathUtils.lerp(bounds.min.x, bounds.max.x, i / 24);
        const z = T.MathUtils.lerp(bounds.min.z, bounds.max.z, j / 24);
        assert.ok(railClearance(x, z) > 2.0, lot.name + ' encroaches on a route');
      }
    lot.traverse((part) => {
      if (part.isMesh) assert.equal(part.layers.mask, 4);
    });
  }
  for (const [a, b] of lines)
    assert.ok(
      railClearance((junctions[a][0] + junctions[b][0]) / 2, (junctions[a][1] + junctions[b][1]) / 2) < 1e-8,
    );
});
test('restoring a greenhouse feeder raises only its roof vents; the header pump has a separate supply', () => {
  const works = yardWorks(new T.Group(), roofKit({ iron: {} }));
  const snapshot = () =>
    works.lots.map((lot) => {
      const rotations = [];
      lot.traverse((p) => {
        if (p.isGroup) rotations.push(p.rotation.toArray().slice(0, 3));
      });
      return JSON.stringify(rotations);
    });
  works.update(0, 1);
  const cold = snapshot();
  works.update(1, 1);
  const first = snapshot();
  assert.notEqual(first[0], cold[0]);
  assert.deepEqual(first.slice(1), cold.slice(1));
  works.update(1 | (1 << 2), 1);
  const live = snapshot();
  assert.notEqual(live[5], first[5]);
  assert.deepEqual(live.slice(1, 5), first.slice(1, 5));
  assert.deepEqual(live.slice(6), first.slice(6));
});


test('letter posts, semaphore sweeps and stored rail parts leave both trolley boards clear', t => {
  const context = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} };
  const previous = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  t.after(() => {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  });
  const yard = new T.Group(),
    kit = { ...roofKit({ iron: {}, railBallast: {} }), letter() {} },
    models = { cart: new T.Group(), pipe: new T.Group(), reelProp: new T.Group() };
  inspectionYard(yard, kit, models, []);
  yard.updateMatrixWorld(true);
  const signs = yard.children.filter(part => part.isSprite && part.layers.isEnabled(2));
  assert.equal(signs.length, junctions.length);
  for (const sign of signs) {
    const { x, z } = sign.position;
    assert.ok(railClearance(x, z) - sign.scale.x / 2 > 1.65);
    assert.ok(yard.children.some(part => part.isMesh && part.position.x === x && part.position.z === z));
  }
  function checkBox(bounds, label) {
    for (let x = bounds.min.x; x <= bounds.max.x + 0.2; x += 0.2)
      for (let z = bounds.min.z; z <= bounds.max.z + 0.2; z += 0.2)
        assert.ok(railClearance(Math.min(x, bounds.max.x), Math.min(z, bounds.max.z)) > 1.4, label);
  }
  for (const [name, count] of [['Stored rails', 24], ['Stored sleepers', 64]]) {
    const stack = yard.getObjectByName(name);
    assert.equal(stack.count, count);
    stack.geometry.computeBoundingBox();
    for (let i = 0; i < count; i++) {
      const matrix = new T.Matrix4();
      stack.getMatrixAt(i, matrix);
      checkBox(stack.geometry.boundingBox.clone().applyMatrix4(matrix.premultiply(stack.matrixWorld)), name);
    }
  }
  const signals = yard.getObjectsByProperty('name', 'Splice signal');
  assert.equal(signals.length, lines.length);
  for (const signal of signals) {
    const arm = signal.children.find(part => part.isGroup);
    for (const angle of [0, 0.46, 1.12]) {
      arm.rotation.z = angle;
      checkBox(new T.Box3().setFromObject(signal), signal.name);
    }
  }
});
