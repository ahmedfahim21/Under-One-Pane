import assert from 'node:assert/strict';
import test from 'node:test';
import { titleGallery } from '../src/ui/title-gallery.ts';

test('title artwork follows the saved chapter and is left alone off the title screen', (t) => {
  const plate = { dataset: {} };
  const previous = globalThis.document;
  globalThis.document = { getElementById: (id) => (id === 'title-plate' ? plate : undefined) };
  t.after(() => { if (previous === undefined) delete globalThis.document; else globalThis.document = previous; });
  const show = titleGallery();
  assert.deepEqual(plate.dataset, {});
  show(true);
  assert.deepEqual(plate.dataset, { scene: 'palm-house' });
  show(true, 'bridge');
  assert.deepEqual(plate.dataset, { scene: 'seed-archive' });
  show(true, 'cart');
  assert.deepEqual(plate.dataset, { scene: 'freight-at-dusk' });
  show(false, 'shutter');
  assert.deepEqual(plate.dataset, { scene: 'freight-at-dusk' });
  show(true, 'shutter');
  assert.deepEqual(plate.dataset, { scene: 'last-shutter' });
  show(true);
  assert.deepEqual(plate.dataset, { scene: 'palm-house' });
});
