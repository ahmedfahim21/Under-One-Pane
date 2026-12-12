import { jumpOnFoot } from '../../core/player.ts';
import { box, type Solid } from '../../core/solid.ts';
import {
  gardenerContact,
  ceiling,
  chapterSolids,
  propFloor,
  walkAgainstSolids,
} from '../../core/collision.ts';
import type { Control, Player } from '../../core/player.ts';
export const landmarks = {
  seed: { x: -3.6, z: -0.85 },
  fan: { x: -4.45, z: 1.3 },
  latch: { x: 3.4, z: 0 },
  finish: { x: 5.7, z: 0 },
} as const;
export const innerEdge = 2.5;
export const vineRoot = -2.55;
export const vineLength = 5.18;

function player(x: number, z: number, rescues = 0): Player {
  return {
    x,
    z,
    y: 0,
    velocity: 0,
    jumpHeld: false,
    buffer: 0,
    grace: 0.1,
    airJumpUsed: false,
    facing: Math.PI / 2,
    rescues,
    moving: false,
  };
}

export function newPuzzle() {
  return {
    seed: player(-5.3, -1.15),
    fan: player(-5.5, 1.35),
    growth: 0,
    bend: 0,
    blowing: false,
    lifting: false,
    latched: false,
    won: false,
  };
}

export type Puzzle = ReturnType<typeof newPuzzle>;

export function near(p: { x: number; z: number }, spot: { x: number; z: number }, radius: number) {
  return Math.hypot(p.x - spot.x, p.z - spot.z) <= radius;
}

export function vinePoint(p: Pick<Puzzle, 'growth' | 'bend'>, t: number) {
  const angle = (p.bend * Math.PI) / 2;
  const reach = Math.sin(angle) * vineLength * p.growth;
  const arch = Math.sin(Math.PI * t) * (0.16 + 1.4 * Math.sin(angle) * Math.cos(angle)) * p.growth;
  return {
    x: vineRoot + reach * t,
    y: -0.18 + Math.cos(angle) * vineLength * p.growth * t + arch,
    z: Math.sin(Math.PI * t) * 0.08 * p.bend,
  };
}

export const stemCount = 29;
export const stemRadius = 0.23;
export const stemWidthScale = 2.1;
export const crossingBend = 0.972;
export function vineCenter(x: number) {
  return vinePoint({ growth: 1, bend: 1 }, Math.min(1, Math.max(0, (x - vineRoot) / vineLength))).z;
}

// Nell can catch a sideways slip, including the first moment at the lip.
// A normal jump, a raised stem or a fall off the back of a roof is never a target.
export function canLift(s: Puzzle) {
  const p = s.seed;
  return s.blowing && !s.latched && !s.lifting && s.bend >= crossingBend &&
    Math.abs(p.x) < innerEdge && Math.abs(p.z - vineCenter(p.x)) > 0.43 &&
    p.velocity <= 0 && p.y < 0.32 && p.y > -2.85;
}
export function bridgeSolids(state: Puzzle) {
  const segments: Solid[] = [];
  if (state.growth > 0.005) {
    let a = vinePoint(state, 0);
    for (let i = 1; i <= stemCount; i++) {
      const b = vinePoint(state, i / stemCount);
      const dx = b.x - a.x,
        dy = b.y - a.y,
        len = Math.hypot(dx, dy);
      const side = stemRadius * 1.12;
      const rx = side * Math.abs(dy / len) + 0.026 * Math.abs(dx / len);
      const ry = side * Math.abs(dx / len) + 0.026 * Math.abs(dy / len);
      const segment = box(
        (a.x + b.x) / 2,
        (a.z + b.z) / 2,
        Math.abs(dx) + 2 * rx,
        Math.abs(b.z - a.z) + 2 * stemRadius * stemWidthScale,
        Math.max(a.y, b.y) + ry,
        Math.min(a.y, b.y) - ry,
      );
      if (state.bend >= crossingBend) segment.step = 0.13;
      segments.push(segment);
      a = b;
    }
  }
  return chapterSolids('bridge', segments);
}

function move(state: Puzzle, who: 'seed' | 'fan', input: Control, dt: number, solids: Solid[]) {
  const p = state[who];
  const length = Math.hypot(input.x, input.z);
  p.moving = length > 0.1;
  const anchored = who === 'fan' && state.blowing;
  const grounded = Math.abs(p.y - propFloor(solids, p, -Infinity)) < 0.14 && p.velocity <= 0;
  const speed = ((!anchored && p.moving ? 3.55 : 0) * (input.boost ?? 1)) / Math.max(1, length);
  const prevX = p.x,
    prevZ = p.z;
  const lifted = who === 'seed' && state.lifting;
  // Clear the edge under gravity before steering inwards. The player keeps forward control.
  const drift = lifted
    ? p.y > 0.33 ? Math.max(-5.6, Math.min(5.6, (vineCenter(p.x) - p.z) * 12)) : 0
    : input.z * speed;
  walkAgainstSolids(
    solids,
    p,
    Math.max(-7.1, Math.min(7.1, p.x + input.x * speed * dt)),
    Math.max(-2.7, Math.min(2.7, p.z + drift * dt)),
  );
  p.moving = Math.hypot(p.x - prevX, p.z - prevZ) > dt * 0.12;
  if (p.moving && !anchored) p.facing = Math.atan2(p.x - prevX, p.z - prevZ);
  if (anchored) p.facing = Math.atan2(vineRoot - p.x, -p.z);
  jumpOnFoot(p, input.jump, grounded, 4.4, dt, anchored || lifted);
  p.velocity -= 12.5 * dt;
  const floor = propFloor(solids, p, -Infinity);
  const rise = p.y + p.velocity * dt;
  const nextY = ceiling(solids, p, rise);
  if (nextY < rise) p.velocity = 0;
  if (p.velocity <= 0 && nextY <= floor && p.y >= floor - 0.55) {
    if (lifted) state.lifting = false;
    p.y = floor;
    p.velocity = 0;
  } else {
    p.y = nextY;
  }
  if (p.y < -3.5) {
    if (lifted) state.lifting = false;
    const inEast = state.latched;
    state[who] = player(
      inEast ? 4.35 : who === 'seed' ? -5.3 : -5.5,
      who === 'seed' ? -1.15 : 1.35,
      p.rescues + 1,
    );
  }
}

export const atPlanter = (s: Puzzle) => near(s.seed, landmarks.seed, 0.93) && Math.abs(s.seed.y) < 0.3;
export const atFan = (s: Puzzle) => near(s.fan, landmarks.fan, 0.95) && Math.abs(s.fan.y) < 0.3;
export const atCatch = (s: Puzzle) =>
  near(s.seed, landmarks.latch, 0.72) && s.seed.x >= 2.58 && Math.abs(s.seed.y) < 0.45;

export function step(state: Puzzle, seed: Control, fan: Control, dt: number) {
  if (state.won) return;
  dt = Math.min(dt, 0.05);
  if (seed.action && atPlanter(state)) {
    state.growth = Math.min(1, state.growth + dt / 0.84);
  }
  state.blowing = !state.latched && state.growth === 1 && fan.action && atFan(state);
  state.bend = state.latched ? 1 : Math.max(0, Math.min(1, state.bend + dt * (state.blowing ? 0.92 : -0.83)));
  if (!state.blowing) state.lifting = false;
  if (fan.jump && !state.fan.jumpHeld && canLift(state)) {
    state.lifting = true;
    // Aim for the same apex even if Nell reacts later or the simulation runs at 20 Hz.
    state.seed.velocity = Math.sqrt(2 * 12.5 * (1.12 - state.seed.y)) + 6.25 * dt;
  }
  const oldSeed = { ...state.seed },
    oldFan = { ...state.fan };
  const solids = bridgeSolids(state);
  move(state, 'seed', seed, dt, solids);
  move(state, 'fan', fan, dt, solids);
  if (state.seed.rescues === oldSeed.rescues && state.fan.rescues === oldFan.rescues) {
    gardenerContact(solids, state.seed, state.fan, oldSeed, oldFan, state.blowing);
  }
  if (seed.action && state.blowing && state.bend >= crossingBend && atCatch(state)) {
    state.latched = true;
    state.lifting = false;
    state.bend = 1;
    state.blowing = false;
  }
  state.won =
    state.latched &&
    [state.seed, state.fan].every((p) => near(p, landmarks.finish, 1.13) && Math.abs(p.y) < 0.45);
}

export function objective(state: Puzzle): [number, string] {
  if (state.won) return [4, 'Both gardeners made it across.'];
  if (state.latched) return [3, 'Meet at the far greenhouse door.'];
  if (state.lifting) return [2, 'Keep the wind steady until Ivo lands.'];
  if (state.growth === 1) return [2, state.blowing && state.bend >= crossingBend
    ? 'Ivo, cross and fasten the vine. Nell, keep the fan on.'
    : 'Nell, bend the vine across the gap.'];
  return [1, 'Grow a bridge to the seed archive.'];
}
