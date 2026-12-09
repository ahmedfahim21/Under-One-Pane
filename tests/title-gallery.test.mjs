import assert from 'node:assert/strict';
import test from 'node:test';
import { titleGallery } from '../src/ui/title-gallery.ts';

test('chapter artwork follows the save on entry and remains browsable between menu pages', (t) => {
  const elements = new Map(['title-plate', 'scenery-name', 'scenery-previous', 'scenery-next'].map((id) => {
    const element = new EventTarget();
    element.dataset = {};
    return [id, element];
  }));
  const previous = globalThis.document;
  globalThis.document = { getElementById: (id) => elements.get(id) };
  t.after(() => { if (previous === undefined) delete globalThis.document; else globalThis.document = previous; });
  const show = titleGallery();
  const check = (id, name) => {
    assert.equal(elements.get('title-plate').dataset.scene, id);
    assert.equal(elements.get('scenery-name').textContent, name);
  };
  const click = (id) => elements.get('scenery-' + id).dispatchEvent(new Event('click'));
  show(true);
  check('palm-house', 'The palm house');
  click('previous');
  check('last-shutter', 'The last shutter');
  click('next');
  click('next');
  show(true);
  check('seed-archive', 'The seed archive');
  show(true, 'cart');
  check('freight-at-dusk', 'The freight cutting');
  click('next');
  show(true, 'cart');
  check('last-shutter', 'The last shutter');
  show(false);
  show(true, 'cart');
  check('freight-at-dusk', 'The freight cutting');
  show(true, 'bridge');
  check('seed-archive', 'The seed archive');
  show(true, 'shutter');
  check('last-shutter', 'The last shutter');
});
