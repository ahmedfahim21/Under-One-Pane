import { bindings } from '../input/look.ts';
import { keyName, type Layout } from '../input/seats.ts';

function part(tag: 'div' | 'span', name: string, label = '') {
  const element = document.createElement(tag);
  element.className = name;
  element.textContent = label;
  return element;
}

const keys = (letters: string) => [...letters].map((letter) => 'Key' + letter);
const keyboardRows = [
  ['Escape', ...Array.from({ length: 12 }, (_, index) => 'F' + (index + 1))],
  ['Backquote', ...[...'1234567890'].map((digit) => 'Digit' + digit), 'Minus', 'Equal', 'Backspace'],
  ['Tab', ...keys('QWERTYUIOP'), 'BracketLeft', 'BracketRight', 'Backslash'],
  ['CapsLock', ...keys('ASDFGHJKL'), 'Semicolon', 'Quote', 'Enter'],
  ['ShiftLeft', ...keys('ZXCVBNM'), 'Comma', 'Period', 'Slash', 'ShiftRight'],
  ['ControlLeft', 'MetaLeft', 'AltLeft', 'Space', 'AltRight', 'MetaRight', 'ContextMenu', 'ControlRight'],
];
const navigationRows = [
  ['PrintScreen', 'ScrollLock', 'Pause'],
  ['Insert', 'Home', 'PageUp'],
  ['Delete', 'End', 'PageDown'],
  ['', '', ''],
  ['', 'ArrowUp', ''],
  ['ArrowLeft', 'ArrowDown', 'ArrowRight'],
];
const keySymbols: Record<string, string> = {
  Escape: 'Esc', Backquote: '`', Minus: '−', Equal: '=', Backspace: '⌫', CapsLock: 'Caps',
  Semicolon: ';', Quote: '’', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Comma: ',',
  Period: '.', Slash: '/', ShiftLeft: '⇧', ShiftRight: '⇧', ControlLeft: 'Ctrl', ControlRight: 'Ctrl',
  MetaLeft: '◇', MetaRight: '◇', AltLeft: 'Alt', AltRight: 'Alt', Space: ' ', Enter: '↵',
  ContextMenu: '≡', PrintScreen: 'Prt', ScrollLock: 'Scr', Insert: 'Ins', PageUp: 'Pg↑', PageDown: 'Pg↓', Delete: 'Del',
  ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓',
};
const padMarks = [
  ['south', 'A'], ['east', 'B'], ['west', 'X'], ['north', 'Y'],
  ['shoulder-left', 'LB'], ['shoulder-right', 'RB'], ['trigger-left', 'LT'], ['trigger-right', 'RT'],
  ['view', '−'], ['menu', '≡'], ['stick-left', ''], ['stick-right', ''],
  ['up', '↑'], ['down', '↓'], ['left', '←'], ['right', '→'],
];
const dualSense = [
  'M46 23C60 20 80 20 94 23H126C140 20 160 20 174 23C197 28 210 56 215 81C220 103 210 111 198 110C182 109 168 92 158 84C151 79 145 79 139 79H81C75 79 69 79 62 84C52 92 38 109 22 110C10 111 0 103 5 81C10 56 23 28 46 23Z',
  'M35 29C51 22 77 22 94 23H126C143 22 169 22 185 29C178 55 165 75 144 81H76C55 75 42 55 35 29Z',
  'M87 27H133L128 48Q110 52 92 48Z',
];
const xbox = [
  'M42 25C59 21 77 25 91 27H129C143 25 161 21 178 25C193 28 204 52 211 75C218 98 209 110 197 110C183 110 171 96 163 87L148 71C144 69 139 69 134 70C120 73 100 73 86 70C81 69 76 69 72 71L57 87C49 96 37 110 23 110C11 110 2 98 9 75C16 52 27 28 42 25Z',
  'M30 35C50 22 72 25 91 27H129C148 25 170 22 190 35C183 58 171 67 148 72C136 67 124 73 110 73C96 73 84 67 72 72C49 67 37 58 30 35Z',
  '',
];

export function controllerFamily(pad: Gamepad | null | undefined) {
  if (/dualsense|dualshock|playstation|054c/i.test(pad?.id ?? '')) return 'PlayStation controller';
  if (/xbox|xinput|045e/i.test(pad?.id ?? '')) return 'Xbox controller';
  return 'Controller';
}

function controllerOutline(playStation: boolean) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 220 116');
  svg.setAttribute('class', 'pad-outline');
  (playStation ? dualSense : xbox).forEach((shape, index) => {
    if (!shape) return;
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('class', ['pad-shell', 'pad-face', 'pad-touch'][index]);
    path.setAttribute('d', shape);
    svg.append(path);
  });
  return svg;
}

export function deviceArt(side: number, layout: Layout, pad: Gamepad | null | undefined) {
  const art = part('div', 'device-art');
  art.setAttribute('aria-hidden', 'true');
  if (pad) {
    const playStation = controllerFamily(pad) === 'PlayStation controller';
    art.dataset.deviceArt = 'controller';
    const body = part('div', 'pad-body' + (playStation ? ' playstation' : ' xbox'));
    body.append(controllerOutline(playStation), part('span', 'pad-cross'));
    padMarks.forEach(([position, label], index) => {
      const face = playStation ? ['×', '○', '□', '△', 'L1', 'R1', 'L2', 'R2'][index] : undefined;
      const mark = part('span', 'pad-mark ' + position, face ?? label);
      mark.dataset.pad = String(index);
      mark.classList.toggle('bound', layout.buttons.includes(index) ||
        (index === 2 && layout.buttons[0] === 7) || index === 10 || index === 11);
      body.append(mark);
    });
    art.append(body);
    return art;
  }
  art.dataset.deviceArt = 'keyboard';
  const body = part('div', 'keyboard-body');
  const bound = new Set([...layout.keys, ...bindings[side]]);
  const extras = [...bound].filter((key) => ![...keyboardRows, ...navigationRows].some((row) => row.includes(key)));
  for (const [className, rows] of [['key-block', keyboardRows], ['nav-block', navigationRows]] as const) {
    const block = part('div', className);
    for (const line of rows) {
      const row = part('div', 'keyboard-row');
      for (const code of line) {
        const key = part('span', 'key-mark', keySymbols[code] ?? keyName(code));
        if (code) key.dataset.key = code;
        if (bound.has(code)) key.classList.add('bound');
        row.append(key);
      }
      block.append(row);
    }
    body.append(block);
  }
  art.append(body);
  if (extras.length) {
    const extraRow = part('div', 'extra-keys');
    for (const code of extras) {
      const key = part('span', 'key-mark bound', keyName(code));
      key.dataset.key = code;
      extraRow.append(key);
    }
    art.append(extraRow);
  }
  return art;
}
