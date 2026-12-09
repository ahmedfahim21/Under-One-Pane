import type { Control } from '../../core/player.ts';

// Eight half-beats per bar. Dots are rests; L, C and R select the three hammers.
const phrases = [
  ['C...L.R.', '..C...L.'],
  ['L.C...R.', '....R.C.'],
  ['R...C.L.', 'L...R...'],
  ['C.R.L...', '..C...C.'],
  ['..L.C.R.', 'L...C...'],
  ['R.C...L.', '..L.R...'],
  ['C.L.R.C.', 'R...C...'],
  ['L...C...', 'C.R...L.'],
  ['R...L.C.', '..C.L...'],
  ['L.R...C.', 'R...C.R.'],
  ['C...R.L.', 'L.C...R.'],
  ['R.C.L...', '..L...C.'],
  ['C.R...L.', 'L...R.C.'],
  ['L...R...', '..C.L.R.'],
  ['R.L.C.R.', 'C...L...'],
  ['C...C...', 'L...R...'],
] as const;
export const score = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 4, 12, 13, 15, 8, 9, 14, 7, 12, 13, 14, 15];
export const eighth = 0.34;
export const barScore = (bar: number) => phrases[score[Math.min(bar, score.length - 1)]];
export const newCarillon = () => ({
  active: false,
  bar: 0,
  time: -4 * eighth,
  hit: [0, 0],
  held: [false, false],
  strikes: [0, 0],
  keys: [1, 1],
  selection: [1, 1],
  missing: [0, 0],
  misses: 0,
});
export type Carillon = ReturnType<typeof newCarillon>;
export function playBar(s: Carillon, a: Control, b: Control, dt: number) {
  const notes = barScore(s.bar);
  s.time += dt;
  [a, b].forEach((c, i) => {
    const key = c.x < -0.4 ? 0 : c.x > 0.4 ? 2 : 1;
    s.selection[i] = key;
    if (c.action && !s.held[i]) {
      s.strikes[i]++;
      s.keys[i] = key;
      const beat = Math.round(s.time / eighth);
      if (beat >= 0 && beat < 8 && Math.abs(s.time - beat * eighth) <= 0.17 && notes[i][beat] === 'LCR'[key])
        s.hit[i] |= 1 << beat;
    }
    s.held[i] = c.action;
  });
  if (s.time < 8 * eighth - 0.17) return false;
  s.missing = notes.map((voice, i) =>
    Array.from(voice).reduce(
      (mask, n, j) => (n !== '.' && !(s.hit[i] & (1 << j)) ? mask | (1 << j) : mask),
      0,
    ),
  );
  const played = s.missing.every((mask) => mask === 0);
  s.time -= 8 * eighth;
  s.hit = [0, 0];
  if (played) s.bar++;
  else s.misses++;
  return played;
}
export function notation(s: Carillon, side: number) {
  return Array.from(barScore(s.bar)[side], (note, i) => {
    const mark = s.hit[side] & (1 << i) ? '✓' : note === '.' ? '·' : { L: '←', C: '◆', R: '→' }[note];
    return i === Math.max(0, Math.round(s.time / eighth)) ? '[' + mark + ']' : mark;
  }).join(' ');
}
