import { clamp as limit } from '../../core/math.ts';
import type { Control } from '../../core/player.ts';
import type { WorkResult as Result } from '../types.ts';
export function separator() {
  return { round: 0, chute: -1, fall: 0, kernel: 0, chaff: 0, wind: 0, flight: false };
}
export function winnow(
  w: ReturnType<typeof separator>,
  a: Control,
  b: Control,
  edge: boolean,
  dt: number,
): Result {
  w.chute = limit(w.chute + a.x * dt * 1.2, -2.3, 1.6);
  const direction = w.round === 1 ? -1 : 1;
  w.wind += ((b.action ? (b.x < -0.1 ? -1 : 1) : 0) - w.wind) * Math.min(1, dt * 4);
  if (!w.flight && edge) {
    w.flight = true;
    w.kernel = w.chaff = w.chute;
    w.fall = 0;
  }
  if (!w.flight) return 'working';
  w.fall += dt * (0.47 + 0.04 * w.round);
  w.kernel += dt * w.wind * 0.42;
  w.chaff += dt * w.wind * (1.94 + 0.16 * w.round);
  if (w.fall < 1) return 'working';
  w.flight = false;
  if (Math.abs(w.kernel) > 0.46 || Math.abs(w.chaff - direction * 2.65) > 0.62) return 'retry';
  w.round++;
  return w.round === 3 ? 'complete' : 'saved';
}
// The archive uses nested sieves. A wider sieve would crush the seed in a smaller one.
export const rackX = [-2.75, 0, 2.75];
export function packingBench() {
  return {
    racks: [[4, 3, 2, 1], [], []] as number[][],
    x: rackX[0],
    height: 2.75,
    carrying: 0,
    moves: 0,
    note: '',
  };
}
export function pack(
  p: ReturnType<typeof packingBench>,
  a: Control,
  b: Control,
  edge: boolean,
  dt: number,
): Result {
  const nearRack = rackX.findIndex((x) => Math.abs(x - p.x) < 0.25);
  const reach = nearRack < 0 ? 0 : 0.66 + (p.racks[nearRack].length - (p.carrying ? 0 : 1)) * 0.3;
  const dx = a.x * 1.95 * dt;
  p.height = limit(p.height - b.z * dt * 1.16, 0.44, 3.3);
  if (!p.carrying || p.height > 2.28) {
    p.x = limit(p.x + dx, rackX[0], rackX[2]);
  } else if (dx) p.note = 'Lift the loaded fork above the brass rail to travel.';
  if (!edge) return 'working';
  if (nearRack < 0 || Math.abs(p.height - reach) > 0.22 || !b.action) {
    p.note = 'Line up with the top rim. Nell holds the air lock while Ivo works the fork.';
    return 'working';
  }
  const rack = p.racks[nearRack],
    top = rack.at(-1);
  if (!p.carrying) {
    if (top === undefined) {
      p.note = 'This rack is empty.';
      return 'working';
    }
    p.carrying = rack.pop()!;
    p.note = '';
    return 'working';
  }
  if (top !== undefined && top < p.carrying) {
    p.note = 'That tray is too wide. It needs a wider tray or an empty rack.';
    return 'retry';
  }
  rack.push(p.carrying);
  p.carrying = 0;
  p.moves++;
  p.note = '';
  return p.racks[2].length === 4 ? 'complete' : 'saved';
}
