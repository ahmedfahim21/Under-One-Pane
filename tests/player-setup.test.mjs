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

test('the controls page lists each side’s live bindings, including remaps and the toggle tool', async () => {
  const { keyboardRows, controllerRows } = await import('../src/ui/controls-sheet.ts');
  const layouts = newLayouts();
  const legend = (rows) => rows.map(({ action, marks, codes, note }) => [action, marks.join(' '), codes.join(' '), note ?? '']);
  assert.deepEqual(legend(keyboardRows(layouts[0], 0)), [
    ['Move', 'W A S D', 'KeyW KeyA KeyS KeyD', ''],
    ['Tool', 'F', 'KeyF', 'hold'],
    ['Jump', 'G', 'KeyG', ''],
    ['Dash', 'Left Shift', 'ShiftLeft', ''],
    ['Camera', 'Q E R C', 'KeyQ KeyE KeyR KeyC', ''],
    ['Recenter', 'Z', 'KeyZ', ''],
    ['Pause', 'P', 'KeyP', ''],
  ]);
  assert.deepEqual(legend(keyboardRows(layouts[1], 1)).slice(0, 2).concat(legend(keyboardRows(layouts[1], 1)).slice(4, 6)), [
    ['Move', '↑ ← ↓ →', 'ArrowUp ArrowLeft ArrowDown ArrowRight', ''],
    ['Tool', 'K', 'KeyK', 'hold'],
    ['Camera', 'J ; I ,', 'KeyJ Semicolon KeyI Comma', ''],
    ['Recenter', 'M', 'KeyM', ''],
  ]);
  assert.deepEqual(legend(controllerRows(layouts[0])), [
    ['Move', 'Left stick', '10', ''],
    ['Tool', 'RT / R2', '7', 'hold'],
    ['Jump', 'A / ×', '0', ''],
    ['Dash', 'B / ○', '1', ''],
    ['Camera', 'Right stick', '11', ''],
    ['Pause', 'Start', '9', ''],
  ]);
  // A remap and the toggle setting change only the rows they affect.
  const before = keyboardRows(layouts[0], 0), padBefore = controllerRows(layouts[0]);
  layouts[0].keys[4] = 'KeyT';
  layouts[0].buttons[1] = 3;
  layouts[0].toggle = true;
  const after = keyboardRows(layouts[0], 0), padAfter = controllerRows(layouts[0]);
  assert.deepEqual(after[1], { action: 'Tool', marks: ['T'], codes: ['KeyT'], note: 'press to switch on and off' });
  assert.deepEqual(after.filter((_, i) => i !== 1), before.filter((_, i) => i !== 1));
  assert.deepEqual(padAfter[1].note, 'press to switch on and off');
  assert.deepEqual(padAfter[2], { action: 'Jump', marks: ['Y / △'], codes: ['3'] });
  assert.deepEqual(padAfter.filter((_, i) => i !== 1 && i !== 2), padBefore.filter((_, i) => i !== 1 && i !== 2));
});
