import { bindings } from '../input/look.ts';
import { keyName, type Layout } from '../input/seats.ts';
import { deviceArt } from './device-art.ts';

export type Device = 'keyboard' | 'controller';
// One legend row: what the action is called and the keys or buttons that do it.
export type ControlRow = { action: string; marks: string[]; codes: string[]; note?: string };

const keyLabels: Record<string, string> = {
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
  Semicolon: ';', Comma: ',', Period: '.', Slash: '/', Quote: '’', Space: 'Space',
};
export const keyLabel = (code: string) => keyLabels[code] ?? keyName(code);
const padLabels = ['A / ×', 'B / ○', 'X / □', 'Y / △', 'LB / L1', 'RB / R1', 'LT / L2', 'RT / R2', 'View', 'Start', 'L3', 'R3'];
export const padLabel = (index: number) => padLabels[index] ?? 'Button ' + index;

export function keyboardRows(layout: Layout, side: number): ControlRow[] {
  const [left, right, forward, back, tool, jump, dash] = layout.keys;
  const [lookLeft, lookRight, lookUp, lookDown, center] = bindings[side];
  const row = (action: string, codes: string[], note?: string): ControlRow =>
    ({ action, codes, marks: codes.map(keyLabel), ...(note ? { note } : {}) });
  return [
    row('Move', [forward, left, back, right]),
    row('Tool', [tool], layout.toggle ? 'press to switch on and off' : 'hold'),
    row('Jump', [jump]),
    row('Dash', [dash]),
    row('Camera', [lookLeft, lookRight, lookUp, lookDown]),
    row('Recenter', [center]),
    row('Pause', ['KeyP']),
  ];
}

// Pad marks in the diagram are numbered by standard gamepad button index; 10 and 11 are the sticks.
export function controllerRows(layout: Layout): ControlRow[] {
  const [tool, jump, dash] = layout.buttons;
  const row = (action: string, indexes: number[], marks: string[], note?: string): ControlRow =>
    ({ action, marks, codes: indexes.map(String), ...(note ? { note } : {}) });
  return [
    row('Move', [10], ['Left stick']),
    row('Tool', [tool], [padLabel(tool)], layout.toggle ? 'press to switch on and off' : 'hold'),
    row('Jump', [jump], [padLabel(jump)]),
    row('Dash', [dash], [padLabel(dash)]),
    row('Camera', [11], ['Right stick']),
    row('Pause', [9], ['Start']),
  ];
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

// Draws one column per screen side: the gardener there, the shared diagram and a legend whose rows
// light their keys on the diagram when hovered or focused.
export function renderControls(sheet: HTMLElement, layouts: Layout[], device: Device, leftGardener: 0 | 1) {
  const columns = layouts.map((layout, side) => {
    const gardener = side === 0 ? leftGardener : 1 - leftGardener;
    const column = element('section', 'controls-side ' + (gardener === 0 ? 'seed' : 'fan'));
    column.setAttribute('aria-label', (side ? 'Right' : 'Left') + ' screen controls');
    const heading = element('p', 'controls-heading', side ? 'Right screen' : 'Left screen');
    heading.append(element('span', 'controls-gardener', gardener === 0 ? 'Ivo' : 'Nell'));
    // The diagram draws a controller for any non-null pad; an empty id gives the generic layout.
    const art = deviceArt(side, layout, device === 'controller' ? ({ id: '' } as Gamepad) : null);
    const legend = element('dl', 'controls-legend');
    const attribute = device === 'keyboard' ? 'data-key' : 'data-pad';
    for (const entry of device === 'keyboard' ? keyboardRows(layout, side) : controllerRows(layout)) {
      const item = element('div', 'controls-row');
      item.tabIndex = 0;
      const marks = element('dd');
      for (const mark of entry.marks) marks.append(element('kbd', 'keycap', mark));
      if (entry.note) marks.append(element('span', 'controls-note', entry.note));
      item.append(element('dt', '', entry.action), marks);
      const light = (on: boolean) => {
        for (const code of entry.codes)
          for (const key of art.querySelectorAll(`[${attribute}="${CSS.escape(code)}"]`)) key.classList.toggle('active', on);
      };
      for (const [type, on] of [['pointerenter', true], ['pointerleave', false], ['focus', true], ['blur', false]] as const)
        item.addEventListener(type, () => light(on));
      legend.append(item);
    }
    column.append(heading, art, legend);
    return column;
  });
  sheet.replaceChildren(...columns);
}

// The Player controls page: a keyboard/controller switch, redrawn from the live layouts each time it opens.
export function controlsPage(sheet: HTMLElement, layouts: () => Layout[], leftGardener: () => 0 | 1) {
  let device: Device = 'keyboard';
  const switches = [...document.querySelectorAll<HTMLButtonElement>('[data-controls]')];
  function draw() {
    for (const button of switches) button.setAttribute('aria-pressed', String(button.dataset.controls === device));
    renderControls(sheet, layouts(), device, leftGardener());
  }
  for (const button of switches)
    button.addEventListener('click', () => {
      device = button.dataset.controls === 'controller' ? 'controller' : 'keyboard';
      draw();
    });
  // While the page is open, a pressed key lights up on whichever diagram binds it.
  const press = (on: boolean) => (event: KeyboardEvent) => {
    if (sheet.offsetParent === null || device !== 'keyboard') return;
    for (const key of sheet.querySelectorAll(`[data-key="${CSS.escape(event.code)}"]`)) key.classList.toggle('active', on);
  };
  addEventListener('keydown', press(true));
  addEventListener('keyup', press(false));
  addEventListener('blur', () => { for (const key of sheet.querySelectorAll('.active')) key.classList.remove('active'); });
  return { draw };
}
