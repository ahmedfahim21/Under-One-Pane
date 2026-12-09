import type { Control } from '../../core/player.ts';
export const intakes = [
  { x: -29, y: 12, kind: 'pin' },
  { x: 12, y: 17, kind: 'wheel' },
  { x: 32, y: 10, kind: 'root' },
  { x: -37, y: 26, kind: 'root' },
  { x: -9, y: 34, kind: 'wheel' },
  { x: 28, y: 29, kind: 'pin' },
  { x: -25, y: 47, kind: 'wheel' },
  { x: 5, y: 53, kind: 'root' },
  { x: 37, y: 48, kind: 'pin' },
] as const;
export const newDive = () => ({
  x: 0,
  y: 1,
  bell: 0,
  depth: 1,
  hose: 7,
  done: 0,
  grip: -1,
  turn: 0,
  pulse: false,
  current: 0,
  note: '',
});
export type Dive = ReturnType<typeof newDive>;
export function submerged(s: Dive, i: number) {
  return !(s.done & (1 << i)) && (i < 3 || (s.done & (i < 6 ? 7 : 63)) === (i < 6 ? 7 : 63));
}
export function dive(s: Dive, a: Control, b: Control, dt: number) {
  s.current += dt;
  s.bell = Math.max(-41, Math.min(41, s.bell + b.x * 4.6 * dt));
  s.depth = Math.max(1, Math.min(48, s.depth + b.z * 3.2 * dt));
  const near =
    s.grip >= 0
      ? s.grip
      : intakes.findIndex((v, i) => submerged(s, i) && Math.hypot(v.x - s.x, v.y - s.y) < 1.45);
  const pulse = a.action && !s.pulse;
  s.pulse = a.action;
  if (near >= 0 && a.action) {
    const v = intakes[near];
    if (s.grip < 0) {
      s.grip = near;
      s.turn = 0;
    }
    // The tether constrains the operator as well as the swimmer when an intake is gripped.
    const range = Math.hypot(s.bell - v.x, s.depth - v.y);
    if (range > s.hose) {
      s.bell = v.x + ((s.bell - v.x) * s.hose) / range;
      s.depth = v.y + ((s.depth - v.y) * s.hose) / range;
    }
    const dx = v.x - s.bell,
      dy = v.y - s.depth,
      span = Math.hypot(dx, dy);
    s.x = v.x;
    s.y = v.y;
    let clear = false;
    if (v.kind === 'root') {
      clear = b.action && dy > 5.3 && Math.abs(dx) < 3.3;
      s.note = 'Grip the root. Raise the bell above it and draw the hose taut.';
    }
    if (v.kind === 'pin') {
      clear = b.action && Math.abs(dx) > 5.3 && Math.abs(dy) < 3;
      s.note = 'Hold the pin. Pull the bell sideways, level with its sleeve.';
    }
    if (v.kind === 'wheel') {
      if (b.action && span < 5.5) s.turn = Math.max(0, s.turn + a.x * dt * 2 * (near % 2 ? -1 : 1));
      clear = s.turn >= 1;
      s.note = 'Bring the bell close. Feed air and turn the wheel ' + (near % 2 ? 'left.' : 'right.');
    }
    if (clear) {
      s.done |= 1 << near;
      s.grip = -1;
      s.turn = 0;
      s.note = 'Intake clear.';
      return true;
    }
    return false;
  }
  s.grip = -1;
  const n = Math.max(1, Math.hypot(a.x, a.z));
  s.x += dt * ((a.x * 3.5) / n + 0.3 * Math.sin(s.y * 0.19 + s.current * 0.26));
  s.y += (dt * a.z * 3.5) / n;
  const dx = s.x - s.bell,
    dy = s.y - s.depth,
    r = Math.hypot(dx, dy);
  if (r > s.hose) {
    s.x = s.bell + (dx * s.hose) / r;
    s.y = s.depth + (dy * s.hose) / r;
  }
  s.x = Math.max(-43, Math.min(43, s.x));
  s.y = Math.max(0.6, Math.min(56, s.y));
  if (pulse) s.note = 'Grip the rim of a lit intake.';
  return false;
}
