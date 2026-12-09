import {
  actions, gardenerIndex, gardeners, keyboardConflict, keyName, newLayouts, seatOrderKey,
  type GardenerId, type Layout, type PadList, seatDevices,
} from '../input/seats.ts';
import { controllerFamily, deviceArt } from './device-art.ts';
import { bindings } from '../input/look.ts';
import { get } from './elements.ts';
export function seatSetup(
  devices: ReturnType<typeof seatDevices>,
  layouts: Layout[],
  leftGardener: GardenerId,
  arrange: (left: GardenerId) => void,
  start: () => void,
) {
  const area = get('seat-list'),
    status = get('seat-status'),
    play = get<HTMLButtonElement>('seats-play');
  let pads: PadList = [],
    signature = '',
    capture: { seat: number; index: number; pad: boolean } | null = null;
  const manual = [false, false];
  const editsOpen = [false, false];
  const lockedKeys = new Set(['Escape', 'KeyP', 'Tab', 'Enter', ...bindings.flat()]);
  function save() {
    try {
      localStorage.setItem('pane.layouts.1', JSON.stringify(layouts));
    } catch (e) {
      console.warn('Could not store control layout', e);
      status.textContent = 'Controls apply for this session.';
    }
  }
  function finish() {
    capture = null;
  }
  function button(title: string, act: () => void) {
    const el = document.createElement('button');
    el.type = 'button';
    el.textContent = title;
    el.onclick = act;
    return el;
  }
  function redraw() {
    const next = JSON.stringify([leftGardener, devices.seats, pads.map((p) => p?.id), layouts, capture]);
    if (next === signature) return;
    signature = next;
    const focused = (document.activeElement as HTMLElement)?.dataset.setup;
    area.replaceChildren();
    devices.seats.forEach((device, seat) => {
      const card = document.createElement('fieldset'),
        legend = document.createElement('legend'),
        role = document.createElement('small');
      const gardener = gardenerIndex(seat, leftGardener);
      card.className = gardener ? 'fan' : 'seed';
      const station = document.createElement('div');
      station.className = 'seat-station';
      role.textContent = gardener ? 'Hand fan' : 'Seed launcher';
      const sideName = seat ? 'Right screen' : 'Left screen';
      legend.textContent = sideName;
      card.append(legend);
      const choices = document.createElement('div');
      choices.className = 'role-choices';
      choices.setAttribute('role', 'group');
      choices.setAttribute('aria-label', sideName + ' gardener');
      station.append(role);
      gardeners.forEach((name, index) => {
        const choose = button(gardener === index ? name : 'Play as ' + name, () => {
          if (gardener === index) return;
          leftGardener = leftGardener === 0 ? 1 : 0;
          arrange(leftGardener);
          finish();
          status.textContent = '';
          try {
            localStorage.setItem(seatOrderKey, String(leftGardener));
          } catch (error) {
            console.warn('Could not store player setup', error);
            status.textContent = 'Screen assignments apply for this session.';
          }
          redraw();
        });
        choose.dataset.setup = 'role-' + seat + '-' + index;
        choose.className = index ? 'fan' : 'seed';
        choose.setAttribute('aria-pressed', String(gardener === index));
        choices.append(choose);
      });
      station.append(choices);
      card.append(station);
      const select = button('', () => {
        const available = [
          -1,
          ...pads.flatMap((p, i) =>
            p && !devices.seats.some((d, j) => j !== seat && d.slot === i && !d.lost) ? [i] : [],
          ),
        ];
        const idx = available.indexOf(device.slot);
        const slot =
          device.lost &&
          pads[device.slot] &&
          !devices.seats.some((d, j) => j !== seat && d.slot === device.slot && !d.lost)
            ? device.slot
            : available[(idx + 1) % available.length];
        devices.claim(seat, slot, pads);
        manual[seat] = true;
        finish();
        status.textContent = '';
        redraw();
      });
      select.id = 'device-' + seat;
      select.dataset.setup = select.id;
      const activePad = devices.pad(seat, pads);
      select.textContent = device.lost
        ? 'Disconnected · choose device'
        : device.slot < 0
          ? 'Shared keyboard'
          : controllerFamily(activePad) + (pads.filter(Boolean).length > 1 ? ' ' + (device.slot + 1) : '');
      select.setAttribute('aria-label', sideName + ' input: ' + select.textContent);
      select.disabled =
        device.slot < 0 &&
        !pads.some((p, i) => p && !devices.seats.some((d, j) => j !== seat && d.slot === i && !d.lost));
      select.title = device.lost ? 'Choose a replacement input' : device.id || 'Cycle through available devices';
      card.append(select, deviceArt(seat, layouts[seat], activePad));
      const meter = document.createElement('small');
      meter.id = 'input-test-' + seat;
      meter.className = 'input-test';
      meter.textContent = activePad ? 'Move a stick to test' : 'Press a key to test';
      card.append(meter);
      const edit = document.createElement('details');
      const summary = document.createElement('summary');
      summary.textContent = 'Bindings and tool behavior';
      summary.dataset.setup = 'bindings-' + seat;
      edit.open = editsOpen[seat];
      edit.ontoggle = () => { editsOpen[seat] = edit.open; };
      edit.append(summary);
      const toggle = button(
        layouts[seat].toggle ? 'Sustained tools · tap to toggle' : 'Sustained tools · hold',
        () => {
          layouts[seat].toggle = !layouts[seat].toggle;
          save();
          redraw();
        },
      );
      toggle.dataset.setup = 'toggle' + seat;
      edit.append(toggle);
      const grid = document.createElement('div');
      grid.className = 'binding-grid';
      const pad = !!activePad;
      const layout = layouts[seat];
      actions.forEach((name, index) => {
        if (pad && index < 4) return;
        const key = button('', () => {
          capture = { seat, index, pad };
          status.textContent = pad
            ? 'Release all buttons, then press the new button.'
            : 'Press a new key. Escape cancels.';
          armed = false;
          redraw();
        });
        key.dataset.setup = 'bind' + seat + index;
        key.disabled = device.lost;
        key.setAttribute('aria-pressed', String(capture?.seat === seat && capture.index === index));
        const code = pad ? layout.buttons[index - 4] : 0;
        const cap = document.createElement('kbd');
        cap.textContent =
          capture?.seat === seat && capture.index === index
            ? '…'
            : pad
              ? padName(code)
              : keyName(layout.keys[index]);
        key.replaceChildren(name, cap);
        grid.append(key);
      });
      edit.append(grid);
      const reset = button('Default bindings', () => {
        const defaults = newLayouts()[seat];
        const blocked = defaults.keys.find((key) => keyboardConflict(layouts, seat, key));
        if (blocked) {
          status.textContent = keyName(blocked) + ' is assigned on the other screen. Change it there before restoring.';
          return;
        }
        Object.assign(layouts[seat], defaults);
        finish();
        status.textContent = 'Default bindings restored.';
        save();
        redraw();
      });
      reset.dataset.setup = 'default-' + seat;
      edit.append(reset);
      card.append(edit);
      area.append(card);
    });
    play.disabled = devices.seats.some((d) => d.lost) || !!capture;
    if (focused) area.querySelector<HTMLElement>('[data-setup="' + focused + '"]')?.focus();
  }
  let armed = false;
  const down = new Set<string>();
  const previousInput = new WeakMap<Element, string>();
  window.addEventListener('keydown', (e) => down.add(e.code));
  window.addEventListener('keyup', (e) => down.delete(e.code));
  window.addEventListener('blur', () => down.clear());
  function meter() {
    devices.seats.forEach((d, i) => {
      const el = get('input-test-' + i),
        pad = devices.pad(i, pads);
      const pressed = pad?.buttons.findIndex((b) => b.pressed) ?? -1,
        idx = [...layouts[i].keys, ...bindings[i]].findIndex((k) => down.has(k));
      const moving = !!pad?.axes.slice(0, 2).some((axis) => Math.abs(axis) > 0.18);
      const turning = !!pad?.axes.slice(2, 4).some((axis) => Math.abs(axis) > 0.18);
      const art = el.previousElementSibling!;
      const action = capture?.seat === i ? capture.index : undefined;
      const input = pad
        ? [pad.buttons.map((button) => Number(button.pressed)).join(''), moving, turning, action].join(':')
        : [...down, action].join(':');
      if (previousInput.get(art) !== input) {
        previousInput.set(art, input);
        for (const mark of art.querySelectorAll<HTMLElement>('[data-key], [data-pad]')) {
          const code = mark.dataset.key;
          const index = Number(mark.dataset.pad);
          const active = pad
            ? pad.buttons[index]?.pressed || (index === 10 && moving) || (index === 11 && turning)
            : !!code && down.has(code);
          const editing = action !== undefined &&
            (pad ? layouts[i].buttons[action - 4] === index : layouts[i].keys[action] === code);
          mark.classList.toggle('active', !!active || editing);
        }
      }
      const value = d.lost
        ? 'Device disconnected'
        : pad
          ? pressed >= 0
            ? padName(pressed)
            : moving || turning
              ? 'Stick moving'
              : 'Move a stick to test'
          : idx >= 0
            ? actions[idx] ?? 'Camera'
            : 'Press a key to test';
      if (el.textContent !== value) el.textContent = value;
      el.classList.toggle('live', !d.lost && (pad ? pressed >= 0 || moving || turning : idx >= 0));
    });
  }
  function bind(code: string | number) {
    if (!capture) return;
    const { seat, index, pad } = capture;
    const conflict = pad
      ? layouts[seat].buttons.some((v, i) => i !== index - 4 && v === code)
      : keyboardConflict(layouts, seat, String(code), index);
    if (conflict) {
      status.textContent = 'Already assigned. Choose another input.';
      return;
    }
    if (pad) layouts[seat].buttons[index - 4] = Number(code);
    else layouts[seat].keys[index] = String(code);
    status.textContent = 'Binding saved.';
    save();
    finish();
    redraw();
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (!capture || get('page-seats').hidden) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.code === 'Escape') {
        finish();
        redraw();
        return;
      }
      if (!capture.pad && !e.repeat && !lockedKeys.has(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey)
        bind(e.code);
    },
    true,
  );
  play.onclick = () => {
    if (!play.disabled) start();
  };
  return {
    update(list: PadList) {
      pads = list;
      if (get('page-seats').hidden) {
        finish();
        return false;
      }
      let assigned = false;
      if (!capture) {
        devices.seats.forEach((device, side) => {
          if (manual[side] || device.slot >= 0) return;
          const slot = pads.findIndex((pad, index) =>
            !!pad && devices.seats.every((other) => other.slot !== index),
          );
          if (slot >= 0) assigned = devices.claim(side, slot, pads) || assigned;
        });
      }
      redraw();
      meter();
      if (!capture) return assigned;
      if (capture.pad) {
        const pad = devices.pad(capture.seat, pads);
        const index = pad?.buttons.findIndex((b) => b.pressed) ?? -1;
        if (index === -1) armed = true;
        else if (armed) {
          if (index === 9 || index === 11) {
            status.textContent = 'Start and right-stick click are reserved for pause and camera reset.';
          } else if (index < 16) bind(index);
          armed = false;
        }
      }
      return true;
    },
    open() {
      status.textContent = '';
      finish();
      redraw();
    },
  };
}
export function padName(i: number) {
  return (
    (
      {
        0: 'A / Cross',
        1: 'B / Circle',
        2: 'X / Square',
        3: 'Y / Triangle',
        4: 'LB / L1',
        5: 'RB / R1',
        6: 'LT / L2',
        7: 'RT / R2',
        8: 'View / Share',
        9: 'Start / Options',
        10: 'Left stick click',
        11: 'Right stick click',
        12: 'D-pad up',
        13: 'D-pad down',
        14: 'D-pad left',
        15: 'D-pad right',
      } as Record<number, string>
    )[i] ?? 'Button ' + (i + 1)
  );
}
