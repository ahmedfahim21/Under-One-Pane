import type { Control } from '../../core/player.ts';

export const packingBins = [
  { name: 'Kitchen', x: -3.5 },
  { name: 'Winter store', x: 3.5 },
];
export const pears = [
  { x: -2.45, y: 2.55, drift: 0.54, bin: 0 },
  { x: 1.95, y: 2.72, drift: -0.68, bin: 1 },
  { x: 2.76, y: 3.72, drift: -0.94, bin: 0 },
  { x: -1.88, y: 3.85, drift: 0.82, bin: 1 },
  { x: -2.65, y: 4.63, drift: 1.05, bin: 0 },
  { x: 2.32, y: 4.68, drift: -1.06, bin: 1 },
];
export const rungSpacing = 0.29,
  lastRung = 14;
export const rungZ = (y: number) => 0.3 - 0.107 * y;
export const fruitGravity = 9.81;
export const gutterHeight = (x: number) => 0.325 + x * 0.027;
export function footOffsets(height: number): [number, number] {
  const level = Math.floor(height / rungSpacing + 1e-8),
    u = Math.max(0, height / rungSpacing - level);
  // Transfer weight only after the leading boot reaches the higher tread.
  const lift = Math.min(1, u * 2),
    follow = Math.max(0, u * 2 - 1);
  const smooth = (v: number) => v * v * (3 - 2 * v);
  const lead = (smooth(lift) - u) * rungSpacing,
    trail = (smooth(follow) - u) * rungSpacing;
  return level % 2 ? [trail, lead] : [lead, trail];
}
export function newPearWall() {
  return {
    done: 0,
    faults: 0,
    packed: 0,
    climber: 0,
    height: 0,
    rung: 0,
    pushSpeed: 0,
    rollSpeed: 0,
    trolley: 0,
    fruit: -1,
    phase: 'tree' as 'tree' | 'fall' | 'trough' | 'apron',
    x: 0,
    y: 0,
    vy: 0,
    snipHeld: false,
    apron: false,
    pourHeld: false,
    cuts: 0,
    catches: 0,
    fault: '',
  };
}
export type PearWall = ReturnType<typeof newPearWall>;
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
export function ripe(s: PearWall, i: number) {
  return i >= 0 && i < pears.length && Math.floor(i / 2) === Math.floor(s.done / 2) && !(s.packed & (1 << i));
}
export function nearestPear(s: PearWall) {
  return pears.reduce((index, p, i) => {
    if (!ripe(s, i)) return index;
    const dist = (j: number) => Math.hypot(s.climber - pears[j].x, s.height + 0.88 - pears[j].y);
    return index < 0 || Math.hypot(s.climber - p.x, s.height + 0.88 - p.y) < dist(index) ? i : index;
  }, -1);
}
export function hookAtStem(s: PearWall, i: number) {
  return i >= 0 && Math.abs(s.height - s.rung * rungSpacing) < 1e-7 &&
    Math.hypot(s.climber - pears[i].x, s.height + 0.88 - pears[i].y) < 0.48;
}
export const catchRadius = 0.63;
export const binReach = 0.6;
export const catchHeight = 1.03;
export function catchX(i: number) {
  const p = pears[i];
  return p.x + p.drift * Math.sqrt((2 * (p.y - catchHeight)) / fruitGravity);
}
export function harvest(s: PearWall, a: Control, b: Control, dt: number) {
  if (s.done >= pears.length) return;
  const climb = -(a.toolZ ?? a.z);
  const settled = Math.abs(s.height - s.rung * rungSpacing) < 1e-7;
  if (settled && Math.abs(climb) > 0.2) s.rung = clamp(s.rung + Math.sign(climb), 0, lastRung);
  const target = s.rung * rungSpacing;
  s.height += clamp(target - s.height, -1.63 * dt, 1.63 * dt);
  if (s.height === 0 && s.rung === 0) {
    s.pushSpeed += clamp(a.x * 2.25 - s.pushSpeed, -12 * dt, 12 * dt);
    s.climber = clamp(s.climber + s.pushSpeed * dt, -3.17, 3.17);
    if (Math.abs(s.climber) === 3.17) s.pushSpeed = 0;
  } else s.pushSpeed = 0;
  s.trolley = clamp(s.trolley + b.x * (s.phase === 'apron' ? 2.15 : 2.85) * dt, -3.72, 3.72);
  const snip = a.action && !s.snipHeld,
    tip = b.jump && !s.pourHeld;
  s.snipHeld = a.action;
  s.apron = b.action;
  s.pourHeld = b.jump;
  if (s.phase === 'tree') {
    const i = nearestPear(s);
    if (snip && hookAtStem(s, i)) {
      Object.assign(s, { fruit: i, x: pears[i].x, y: pears[i].y, vy: 0, phase: 'fall' });
      s.cuts++;
    }
    return;
  }
  const p = pears[s.fruit];
  if (s.phase === 'fall') {
    const last = s.y;
    const startX = s.x,
      startVelocity = s.vy;
    s.y += s.vy * dt - 0.5 * fruitGravity * dt * dt;
    s.vy -= fruitGravity * dt;
    s.x += p.drift * dt;
    const crossingTime =
      (startVelocity + Math.sqrt(startVelocity ** 2 + 2 * fruitGravity * Math.max(0, last - catchHeight))) /
      fruitGravity;
    const impactX = startX + p.drift * crossingTime;
    if (last >= catchHeight && s.y <= catchHeight && b.action && Math.abs(s.trolley - impactX) < catchRadius) {
      s.phase = 'apron';
      s.fault = '';
      s.catches++;
    } else if (s.y <= gutterHeight(s.x)) {
      s.x = clamp(s.x, -3.6, 3.6);
      s.y = gutterHeight(s.x);
      s.rollSpeed = p.drift * 0.45;
      s.vy = 0;
      s.phase = 'trough';
      s.fault = 'The windfall is in the gutter. Roll alongside and lift it with the apron.';
      s.faults++;
    }
  } else if (s.phase === 'trough') {
    s.rollSpeed = Math.max(-1.48, s.rollSpeed - fruitGravity * 0.027 * dt);
    s.x = clamp(s.x + s.rollSpeed * dt, -3.6, 3.6);
    if (Math.abs(s.x) === 3.6) s.rollSpeed = 0;
    s.y = gutterHeight(s.x);
    if (b.action && Math.abs(s.trolley - s.x) < 0.53) {
      s.phase = 'apron';
      s.fault = '';
      s.catches++;
    }
  } else if (tip) {
    const bin = packingBins[p.bin];
    if (Math.abs(s.trolley - bin.x) < binReach) {
      s.packed |= 1 << s.fruit;
      s.done++;
      s.fruit = -1;
      s.phase = 'tree';
      s.fault = '';
    } else {
      s.fault = 'Bring the apron to the ' + bin.name.toLowerCase() + ' box before tipping.';
      s.faults++;
    }
  }
}
