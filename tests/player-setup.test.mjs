import assert from 'node:assert/strict';
import test from 'node:test';
import { gardenerIndex, keyboardConflict, keyboardHint, newLayouts, splitPane } from '../src/input/seats.ts';
import { dragLook } from '../src/input/look.ts';

test('swapping the gardeners swaps all pane coordinates and leaves full-width films intact', () => {
  const left = { x: 0, width: 640 }, right = { x: 640, width: 641 };
  assert.deepEqual([splitPane(1281, 0, 0), splitPane(1281, 1, 0)], [left, right]);
  assert.deepEqual([splitPane(1281, 0, 1), splitPane(1281, 1, 1)], [right, left]);
  assert.deepEqual(splitPane(1281, 0, 1, true), { x: 0, width: 1281 });
  assert.deepEqual([gardenerIndex(0, 1), gardenerIndex(1, 1)], [1, 0]);
});

test('the hint names the physical bindings of the role in that pane, including remaps', () => {
  const layouts = newLayouts();
  const hint = (role, word) => keyboardHint(word, role, layouts[gardenerIndex(role, 1)]);
  assert.deepEqual(
    [hint(0, 'WASD'), hint(0, 'F'), hint(0, 'G'), hint(1, '← →'), hint(1, 'Up'), hint(1, 'K'), hint(1, 'L')],
    ['Up / Left / Down / Right', 'K', 'L', 'A / D', 'W', 'F', 'G'],
  );
  layouts[0].keys[4] = 'KeyB';
  assert.equal(hint(1, 'K'), 'B');
  assert.equal(hint(0, 'F'), 'K');
});

test('mouse drag follows the selected pane after the characters swap', () => {
  const oldWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { value: new EventTarget(), configurable: true });
  const views = [{ yaw: 0, pitch: 0 }, { yaw: 0, pitch: 0 }];
  const canvas = Object.assign(new EventTarget(), {
    getBoundingClientRect: () => ({ left: 0, width: 800 }),
    setPointerCapture() {},
    hasPointerCapture: () => false,
  });
  const pointer = (type, clientX) => canvas.dispatchEvent(Object.assign(new Event(type), {
    pointerId: 1, button: 0, clientX, clientY: 200,
  }));
  try {
    dragLook(canvas, views, () => true, () => undefined, (side) => gardenerIndex(side, 1));
    pointer('pointerdown', 200);
    pointer('pointermove', 460);
    pointer('pointerup', 460);
    assert.deepEqual(views[0], { yaw: 0, pitch: 0 });
    assert.ok(views[1].yaw < 0);
    pointer('pointerdown', 600);
    pointer('pointermove', 560);
    assert.ok(views[0].yaw > 0);
  } finally {
    if (oldWindow) Object.defineProperty(globalThis, 'window', oldWindow);
    else delete globalThis.window;
  }
});

test('a reset cannot reclaim a default key assigned to the other physical screen', () => {
  const layouts = newLayouts();
  assert.equal(keyboardConflict(layouts, 0, 'KeyF'), false);
  assert.equal(keyboardConflict(layouts, 0, 'KeyF', 4), false);
  assert.equal(keyboardConflict(layouts, 0, 'KeyF', 3), true);
  layouts[0].keys[4] = 'KeyB';
  layouts[1].keys[4] = 'KeyF';
  assert.equal(keyboardConflict(layouts, 0, 'KeyF'), true);
  assert.equal(keyboardConflict(layouts, 1, 'KeyF'), false);
});
