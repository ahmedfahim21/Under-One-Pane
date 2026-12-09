export const actions = ['left', 'right', 'forward', 'back', 'tool', 'jump', 'dash'] as const;
export type Action = (typeof actions)[number];
export const defaultKeys = [
  ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyF', 'KeyG', 'ShiftLeft'],
  ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyK', 'KeyL', 'ShiftRight'],
];
export type PadList = readonly (Gamepad | null)[];
export const keyName = (key: string) =>
  key
    .replace(/^Key|^Digit/, '')
    .replace('Arrow', '')
    .replace('ShiftLeft', 'Left Shift')
    .replace('ShiftRight', 'Right Shift');
export function seatDevices() {
  const seats = Array.from({ length: 2 }, () => ({ slot: -1, id: '', lost: false }));
  function claim(seat: number, slot: number, pads: PadList) {
    if (slot >= 0 && (!pads[slot] || seats.some((s, i) => i !== seat && s.slot === slot && !s.lost)))
      return false;
    Object.assign(seats[seat], { slot, id: pads[slot]?.id ?? '', lost: false });
    return true;
  }
  function poll(pads: PadList) {
    let lost = false;
    for (const seat of seats)
      if (!seat.lost && seat.slot >= 0 && (!pads[seat.slot] || pads[seat.slot]?.id !== seat.id)) {
        seat.lost = true;
        lost = true;
      }
    return lost;
  }
  return {
    seats,
    claim,
    poll,
    disconnect(slot: number) {
      for (const seat of seats) if (seat.slot === slot) seat.lost = true;
    },
    pad: (i: number, pads: PadList) => (seats[i].lost ? null : pads[seats[i].slot]),
  };
}
export function newLayouts() {
  return defaultKeys.map((keys) => ({ keys: [...keys], toggle: false, buttons: [7, 0, 1] }));
}
export type Layout = ReturnType<typeof newLayouts>[number];
export function loadLayouts() {
  const defaults = newLayouts();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = localStorage.getItem('pane.layouts.1');
    if (!raw) return defaults;
    const found = JSON.parse(raw);
    for (const [i, row] of defaults.entries()) {
      const s = found[i];
      if (
        Array.isArray(s?.keys) &&
        s.keys.length === 7 &&
        s.keys.every((k: unknown) => typeof k === 'string')
      )
        row.keys = s.keys;
      if (
        Array.isArray(s?.buttons) &&
        s.buttons.length === 3 &&
        s.buttons.every((n: unknown) => Number.isInteger(n) && Number(n) >= 0 && Number(n) < 16)
      )
        row.buttons = s.buttons;
      row.toggle = s?.toggle === true;
    }
    return defaults;
  } catch (e) {
    console.warn('Could not read control layouts', e);
    return defaults;
  }
}
export function keyboardConflict(layouts: Layout[], side: number, key: string, action = -1) {
  return layouts.some((layout, i) =>
    layout.keys.some((bound, j) => bound === key && (i !== side || (action >= 0 && j !== action))),
  );
}
export function holdSwitch() {
  let previous = false,
    latched = false,
    blocked = false;
  return {
    clear() {
      previous = false;
      latched = false;
      blocked = true;
    },
    sample(held: boolean, enabled: boolean) {
      if (!enabled) {
        previous = held;
        latched = false;
        blocked = false;
        return held;
      }
      if (!held) blocked = false;
      if (blocked) return false;
      if (held && !previous) latched = !latched;
      previous = held;
      return latched;
    },
  };
}

export type GardenerId = 0 | 1;
export const gardeners = ['Ivo', 'Nell'] as const;
export const seatOrderKey = 'pane.leftGardener.1';

export function gardenerIndex(index: number, leftGardener: GardenerId) {
  return leftGardener === 1 ? 1 - index : index;
}

export function splitPane(width: number, role: number, leftGardener: GardenerId, full = false) {
  if (full) return { x: 0, width };
  const split = Math.floor(width / 2);
  return gardenerIndex(role, leftGardener) === 0
    ? { x: 0, width: split }
    : { x: split, width: width - split };
}

export function keyboardHint(word: string, role: number, layout: Layout) {
  if (word === 'WASD')
    return layout.keys.slice(0, 4).every((k, i) => k === defaultKeys[0][i])
      ? 'WASD'
      : [2, 0, 3, 1].map((i) => keyName(layout.keys[i])).join(' / ');
  if (word === 'A / D' || word === '← →')
    return [0, 1].map((i) => keyName(layout.keys[i])).join(' / ');
  if (word === 'Up' || word === 'Down') return keyName(layout.keys[word === 'Up' ? 2 : 3]);
  const index = defaultKeys[role].findIndex((key) => keyName(key) === word);
  return index < 0 ? word : keyName(layout.keys[index]);
}
