// Under One Pane's title lettering: condensed capitals in the manner of cast-brass greenhouse signs,
// drawn here as stroke centrelines and set as inline SVG. A brass stroke carries a fine engraved
// groove down its middle, the inline letter of Victorian shopfronts and glasshouse plates.
//
// Every glyph sits on a 100-unit cap height. A stroke is WEIGHT wide, so a centreline runs from
// EDGE to 100 - EDGE vertically and from EDGE to width - EDGE across.

export const WEIGHT = 13;
const EDGE = WEIGHT / 2,
  t = EDGE,
  b = 100 - EDGE,
  m = 50;
const TRACK = 7;

// Pairs whose open sides would leave a hole: bars over rounds, diagonals into diagonals.
const open = { T: 'right left', V: 'right left', W: 'right left', Y: 'right left', A: 'right left', L: 'right', P: 'right', F: 'right' } as Record<string, string>;
const roundish = new Set([...'OCGQS']);
export function kern(a: string, b: string) {
  const out = open[a]?.includes('right'),
    into = open[b]?.includes('left');
  if (a === 'T' && b === 'T') return -6;
  if ((a === 'L' && 'TVWY'.includes(b)) || ('TVWY'.includes(a) && b === 'A') || (a === 'A' && 'TVWY'.includes(b))) return -12;
  if ((a === 'P' || a === 'F') && b === 'A') return -8;
  if ((a === 'T' && roundish.has(b)) || (roundish.has(a) && b === 'T')) return -4;
  return out && into ? -4 : 0;
}

type Glyph = { width: number; path: string; dots?: boolean };
const n = (v: number) => +v.toFixed(2);

function glyph(width: number, draw: (l: number, r: number, c: number) => string, dots = false): Glyph {
  const l = EDGE,
    r = width - EDGE,
    c = width / 2;
  return { width, path: draw(l, r, c), dots };
}

// A stadium: straight sides and full round ends, the condensed O the rest of the round letters follow.
const round = (l: number, r: number) => (r - l) / 2;

export const glyphs: Record<string, Glyph> = {
  A: glyph(60, (l, r, c) => {
    const bar = 68,
      reach = (b - bar) / (b - t);
    return `M${l},${b} L${c - 5},${t} H${c + 5} L${r},${b} M${l + (c - 5 - l) * reach},${bar} H${r - (r - c - 5) * reach}`;
  }),
  B: glyph(56, (l, r) => {
    const top = (m - t) / 2 - 1,
      low = (b - m) / 2;
    return `M${l},${b} V${t} H${r - 4 - top} A${top},${top} 0 0 1 ${r - 4 - top},${m} H${l} M${r - 4 - top},${m} H${r - low} A${low},${low} 0 0 1 ${r - low},${b} H${l}`;
  }),
  C: glyph(56, (l, r) => {
    const k = round(l, r);
    return `M${r},${t + k} A${k},${k} 0 0 0 ${l},${t + k} V${b - k} A${k},${k} 0 0 0 ${r},${b - k}`;
  }),
  D: glyph(58, (l, r) => {
    const k = 22;
    return `M${l},${t} H${r - k} A${k},${k} 0 0 1 ${r},${t + k} V${b - k} A${k},${k} 0 0 1 ${r - k},${b} H${l} Z`;
  }),
  E: glyph(50, (l, r) => `M${r},${t} H${l} V${b} H${r} M${l},${m} H${r - 6}`),
  F: glyph(48, (l, r) => `M${r},${t} H${l} V${b} M${l},${m} H${r - 6}`),
  G: glyph(58, (l, r, c) => {
    const k = round(l, r);
    return `M${r},${t + k} A${k},${k} 0 0 0 ${l},${t + k} V${b - k} A${k},${k} 0 0 0 ${r},${b - k} V${56} H${c + 1}`;
  }),
  H: glyph(58, (l, r) => `M${l},${t} V${b} M${r},${t} V${b} M${l},${m} H${r}`),
  I: glyph(WEIGHT, (l) => `M${l},${t} V${b}`),
  J: glyph(46, (l, r) => {
    const k = round(l, r);
    return `M${r},${t} V${b - k} A${k},${k} 0 0 1 ${l},${b - k} V${b - k - 8}`;
  }),
  K: glyph(56, (l, r) => `M${l},${t} V${b} M${r},${t} L${l},${64} M${l + 17},${48} L${r},${b}`),
  L: glyph(46, (l, r) => `M${l},${t} V${b} H${r}`),
  M: glyph(74, (l, r, c) => `M${l},${b} V${t} L${c},${72} L${r},${t} V${b}`),
  N: glyph(60, (l, r) => `M${l},${b} V${t} L${r},${b} V${t}`),
  O: glyph(58, (l, r) => {
    const k = round(l, r);
    return `M${l},${t + k} A${k},${k} 0 0 1 ${r},${t + k} V${b - k} A${k},${k} 0 0 1 ${l},${b - k} Z`;
  }),
  P: glyph(54, (l, r) => {
    const k = (56 - t) / 2;
    return `M${l},${b} V${t} H${r - k} A${k},${k} 0 0 1 ${r - k},${56} H${l}`;
  }),
  Q: glyph(58, (l, r, c) => {
    const k = round(l, r);
    return `M${l},${t + k} A${k},${k} 0 0 1 ${r},${t + k} V${b - k} A${k},${k} 0 0 1 ${l},${b - k} Z M${c + 4},${72} L${r + 5},${b + 5}`;
  }),
  R: glyph(56, (l, r, c) => {
    const k = (56 - t) / 2;
    return `M${l},${b} V${t} H${r - k} A${k},${k} 0 0 1 ${r - k},${56} H${l} M${c - 1},${56} L${r},${b}`;
  }),
  S: glyph(54, (l, r, c) => {
    const rx = round(l, r),
      top = (m - t) / 2,
      low = (b - m) / 2;
    const start = 25 * (Math.PI / 180),
      end = 205 * (Math.PI / 180);
    const x1 = c + rx * Math.cos(start),
      y1 = t + top - top * Math.sin(start);
    const x2 = c + rx * Math.cos(end),
      y2 = m + low - low * Math.sin(end);
    return `M${x1},${y1} A${rx},${top} 0 1 0 ${c},${m} A${rx},${low} 0 1 1 ${x2},${y2}`;
  }),
  T: glyph(52, (l, r, c) => `M${l},${t} H${r} M${c},${t} V${b}`),
  U: glyph(58, (l, r) => {
    const k = round(l, r);
    return `M${l},${t} V${b - k} A${k},${k} 0 0 0 ${r},${b - k} V${t}`;
  }),
  V: glyph(60, (l, r, c) => `M${l},${t} L${c - 4},${b} H${c + 4} L${r},${t}`),
  W: glyph(82, (l, r, c) => `M${l},${t} L${l + 15},${b} L${c},${t + 22} L${r - 15},${b} L${r},${t}`),
  X: glyph(58, (l, r) => `M${l},${t} L${r},${b} M${r},${t} L${l},${b}`),
  Y: glyph(60, (l, r, c) => `M${l},${t} L${c},${54} L${r},${t} M${c},${54} V${b}`),
  Z: glyph(52, (l, r) => `M${l},${t} H${r} L${l},${b} H${r}`),
  '0': glyph(52, (l, r) => {
    const k = round(l, r);
    return `M${l},${t + k} A${k},${k} 0 0 1 ${r},${t + k} V${b - k} A${k},${k} 0 0 1 ${l},${b - k} Z`;
  }),
  '1': glyph(40, (l, _r, c) => `M${l},${t + 14} L${c + 3},${t} V${b}`),
  '2': glyph(52, (l, r) => {
    const k = round(l, r);
    return `M${l},${t + k} A${k},${k} 0 0 1 ${r},${t + k} C${r},${t + k + 22} ${l},${b - 26} ${l},${b} H${r}`;
  }),
  '3': glyph(52, (l, r, c) => `M${l},${t} H${r} L${c - 2},${m - 6} C${r + 2},${m - 6} ${r + 2},${b} ${c},${b} C${l + 9},${b} ${l},${b - 6} ${l},${b - 14}`),
  '4': glyph(54, (l, r) => `M${r - 12},${b} V${t} L${l},${68} H${r}`),
  '5': glyph(52, (l, r, c) => `M${r},${t} H${l} V${47} C${l + 6},${43} ${c - 3},${42} ${c},${42} C${r + 2},${42} ${r + 2},${b} ${c},${b} C${l + 9},${b} ${l},${b - 6} ${l},${b - 14}`),
  '6': glyph(52, (l, r) => {
    const rx = round(l, r),
      ry = 22;
    return `M${r - 3},${t + 3} C${l + 8},${t + 9} ${l},${32} ${l},${b - ry} A${rx},${ry} 0 0 0 ${r},${b - ry} A${rx},${ry} 0 0 0 ${l},${b - ry}`;
  }),
  '7': glyph(50, (l, r, c) => `M${l},${t} H${r} L${c - 4},${b}`),
  '8': glyph(52, (_l, _r, c) => {
    const top = 18,
      low = 22,
      rt = (m - 2 - t) / 2,
      rb = (b - m + 2) / 2;
    return `M${c},${m - 2} A${top},${rt} 0 1 1 ${c},${t} A${top},${rt} 0 1 1 ${c},${m - 2} A${low},${rb} 0 1 0 ${c},${b} A${low},${rb} 0 1 0 ${c},${m - 2}`;
  }),
  '9': glyph(52, (l, r) => {
    const rx = round(l, r),
      ry = 22;
    return `M${l + 3},${b - 3} C${r - 8},${b - 9} ${r},${b - 32} ${r},${t + ry} A${rx},${ry} 0 0 0 ${l},${t + ry} A${rx},${ry} 0 0 0 ${r},${t + ry}`;
  }),
  '.': glyph(WEIGHT, (l) => `M${l},${b - EDGE} V${b + EDGE}`, true),
  ',': glyph(WEIGHT + 4, (l) => `M${l + 2},${b - EDGE} V${b + 4} L${l - 2},${b + 14}`, true),
  '·': glyph(WEIGHT + 10, (_l, _r, c) => `M${c},${m - EDGE} V${m + EDGE}`, true),
  '’': glyph(WEIGHT + 4, (l) => `M${l + 2},${t - EDGE} V${t + 10} L${l - 2},${t + 22}`, true),
  '-': glyph(34, (l, r) => `M${l},${62} H${r}`),
};
glyphs["'"] = glyphs['’'];

export function wordWidth(word: string) {
  return setWord(word).width;
}

// Lays out one word: each glyph's path is moved to its place along the line.
export function setWord(word: string) {
  let x = 0;
  const parts: { path: string; dots: boolean }[] = [];
  const letters = [...word];
  letters.forEach((ch, i) => {
    const g = glyphs[ch];
    if (!g) throw Error(`The title lettering has no glyph for "${ch}" in "${word}"`);
    if (i) x += TRACK + kern(letters[i - 1], ch);
    parts.push({ path: translate(g.path, x), dots: !!g.dots });
    x += g.width;
  });
  return { parts, width: x };
}

// Moves every absolute x in a path by dx. Glyph paths only use absolute commands M L H V C A Z.
function translate(path: string, dx: number) {
  return path.replace(/([MLHVCAZ])([^MLHVCAZ]*)/g, (_, cmd: string, args: string) => {
    const v = args.trim() ? args.trim().split(/[\s,]+/).map(Number) : [];
    const moved =
      cmd === 'H'
        ? v.map((x) => x + dx)
        : cmd === 'V' || cmd === 'Z'
          ? v
          : cmd === 'A'
            ? v.map((x, i) => (i % 7 === 5 ? x + dx : x))
            : v.map((x, i) => (i % 2 === 0 ? x + dx : x));
    return cmd + moved.map(n).join(' ');
  });
}

const SVG = 'http://www.w3.org/2000/svg';
// Room for the comma's tail and the Q's leg below the baseline.
const DEPTH = 18;

function wordSvg(word: string) {
  const { parts, width } = setWord(word);
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `${-EDGE} 0 ${width + WEIGHT} ${100 + DEPTH}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('lettered-word');
  svg.style.width = `${(width + WEIGHT) / 100}em`;
  // The groove runs down the strokes, not through the square dots of punctuation.
  for (const layer of ['body', 'groove']) {
    const path = document.createElementNS(SVG, 'path');
    const drawn = layer === 'groove' ? parts.filter((p) => !p.dots) : parts;
    path.setAttribute('d', drawn.map((p) => p.path).join(' '));
    path.classList.add('lettered-' + layer);
    svg.append(path);
  }
  return svg;
}

let defined = false;
function defineBrass() {
  if (defined) return;
  defined = true;
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('lettering-defs');
  svg.innerHTML =
    '<defs><linearGradient id="lettering-brass" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100">' +
    '<stop offset="0" class="brass-top"/><stop offset=".46" class="brass-hi"/>' +
    '<stop offset=".54" class="brass"/><stop offset="1" class="brass-lo"/></linearGradient></defs>';
  document.body.append(svg);
}

// Sets `text` in the title lettering. The words wrap like text; screen readers get the text itself.
export function letter(el: HTMLElement, text: string) {
  if (el.dataset.lettered === text) return;
  defineBrass();
  el.dataset.lettered = text;
  const spoken = document.createElement('span');
  spoken.className = 'lettered-text';
  spoken.textContent = text;
  const words = text
    .toUpperCase()
    .split(/\s+/)
    .filter(Boolean)
    .flatMap((word, i) => (i ? [document.createTextNode(' '), wordSvg(word)] : [wordSvg(word)]));
  el.classList.add('lettered');
  el.replaceChildren(spoken, ...words);
}
