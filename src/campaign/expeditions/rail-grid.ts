import type { Control } from '../../core/player.ts';
export const junctions = [
  [-32, -22],
  [-10, -24],
  [13, -24],
  [34, -16],
  [-36, 0],
  [-12, 0],
  [11, -2],
  [35, 5],
  [-28, 22],
  [-6, 25],
  [16, 22],
  [34, 26],
  [0, 44],
  [-48, 21],
];
export const lines = [
  [0, 1],
  [1, 2],
  [2, 3],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7],
  [4, 5],
  [5, 6],
  [6, 7],
  [4, 8],
  [5, 9],
  [6, 10],
  [7, 11],
  [8, 9],
  [9, 10],
  [10, 11],
  [9, 12],
  [10, 12],
  [4, 13],
  [8, 13],
];
export const sidings = (node: number) => lines.flatMap(([a, b], i) => (a === node || b === node ? [i] : []));
export const otherEnd = (edge: number, node: number) =>
  lines[edge][0] === node ? lines[edge][1] : lines[edge][0];
export const railLength = (edge: number) => {
  const [a, b] = lines[edge];
  return Math.hypot(junctions[a][0] - junctions[b][0], junctions[a][1] - junctions[b][1]);
};
export function newGrid() {
  return {
    node: 0,
    edge: -1,
    choice: 0,
    travel: 0,
    speed: 0,
    lit: 0,
    lever: 0,
    spliced: false,
    note: '',
    wheel: 0,
    recoil: 0,
    tripped: false,
  };
}
export type Grid = ReturnType<typeof newGrid>;
// The insulating strip has one fixed position in the yard, in either direction of travel.
export const jointFraction = 0.53;
export const brakeRate = 2.7;
export function jointDistance(s: Grid) {
  if (s.edge < 0) return 0;
  return railLength(s.edge) * (lines[s.edge][0] === s.node ? jointFraction : 1 - jointFraction);
}
export function driveGrid(s: Grid, a: Control, b: Control, dt: number) {
  if (s.edge < 0) {
    const options = sidings(s.node),
      lever = Math.sign(Math.abs(a.x) > 0.4 ? a.x : 0);
    if (lever && lever !== s.lever) s.choice = (s.choice + lever + options.length) % options.length;
    s.lever = lever;
    if (a.action && b.action) {
      s.edge = options[s.choice];
      s.travel = 0;
      s.spliced = !!(s.lit & (1 << s.edge));
      s.note = '';
    }
    return false;
  }
  if (s.tripped) {
    const retreat = Math.min(s.recoil, dt * (1.2 + s.recoil * 1.7));
    s.travel = Math.max(0, s.travel - retreat);
    s.recoil -= retreat;
    if (s.recoil === 0 && !b.action) {
      s.tripped = false;
      s.note = 'Safety dogs reset.';
    }
    return false;
  }
  const length = railLength(s.edge),
    joint = jointDistance(s),
    left = joint - s.travel;
  if (!s.spliced && left < 0.48) {
    const alignment = s.edge % 2 ? 0.72 : -0.72;
    s.wheel = Math.max(-1, Math.min(1, s.wheel + a.x * dt * 1.6));
    if (Math.abs(s.wheel - alignment) < 0.16 && a.action && !b.action && s.speed < 0.23) {
      s.spliced = true;
      s.note = 'Contact made.';
    }
  }
  s.speed = Math.max(0, Math.min(4.8, s.speed + (b.action ? 1.55 : -brakeRate) * dt));
  const next = s.travel + s.speed * dt;
  if (!s.spliced && next >= joint) {
    s.travel = joint;
    if (s.speed > 1.15) {
      s.tripped = true;
      s.recoil = Math.min(2.4, s.speed * 0.52);
      s.note = 'The dogs caught the axle. Release the drive, then approach slowly.';
    } else s.note = 'Seat the copper shoe at the stripe.';
    s.speed = 0;
    return false;
  }
  s.travel = Math.min(length, next);
  if (s.travel < length - 0.01) return false;
  s.lit |= 1 << s.edge;
  s.node = otherEnd(s.edge, s.node);
  s.edge = -1;
  s.travel = 0;
  s.choice = 0;
  s.speed = 0;
  s.lever = 0;
  s.note = '';
  return true;
}
export const gridComplete = (s: Grid) => s.lit === (1 << lines.length) - 1 && s.node === 0;
export function trolleyPosition(s: Grid) {
  const a = junctions[s.node];
  if (s.edge < 0) return { x: a[0], z: a[1] };
  const b = junctions[otherEnd(s.edge, s.node)],
    f = s.travel / railLength(s.edge);
  return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f };
}
