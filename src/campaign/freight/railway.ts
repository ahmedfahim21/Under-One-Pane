import { jumpOnFoot } from '../../core/player.ts';
import { box, prop, type Solid } from '../../core/solid.ts';
import {
  gardenerContact,
  ceiling,
  chapterSolids,
  shoulderRadius, radius,
  propFloor,
  walkAgainstSolids,
} from '../../core/collision.ts';
import type { Control, Player } from '../../core/player.ts';

export const switches = [
  { x: -3.15, z: -1.55, crossing: -2.56, lane: -0.62 },
  { x: -0.38, z: -1.55, crossing: 0.21, lane: 0.62 },
  { x: 2.44, z: -1.55, crossing: 3.03, lane: -0.62 },
] as const;

export const runningBoard = { z: 0.68, depth: 0.57, footZ: 0.75, top: 0.41 };
const boardingMark = 4.6;
const dock = 7.48;
const laneTolerance = 0.42;

function onFoot(x: number, z: number): Player {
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
    rescues: 0,
    moving: false,
  };
}

type StopReason = 'missing-vine' | 'wrong-side';

export function newCartRun() {
  return {
    seed: onFoot(-5.55, -1.15),
    fan: onFoot(-6.2, 1.05),
    x: -6.25,
    z: 0,
    speed: 0,
    planted: switches.map(() => false),
    growthTime: switches.map(() => 1),
    next: 0,
    mounts: [
      { leg: 0, side: 1, hop: 0 },
      { leg: 0, side: 1, hop: 0 },
    ],
    fanAboard: false,
    seedAboard: false,
    fault: null as StopReason | null,
    pause: 0,
    won: false,
  };
}

export type CartRun = ReturnType<typeof newCartRun>;

function distance(a: { x: number; z: number }, b: { x: number; z: number }) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

export function bumperScale(s: CartRun, index: number) {
  const t = Math.min(1, s.growthTime[index] * 3.4);
  return 0.02 + 0.98 * t * t * (3 - 2 * t);
}

export function freightSolids(state: CartRun) {
  return chapterSolids('cart', [
    ...prop('cart', state.x, 0.018, state.z, -0.1),
    box(state.x, state.z + runningBoard.z, 1.55, runningBoard.depth, runningBoard.top, 0.31),
    ...switches.flatMap((s, i) =>
      state.planted[i] ? prop('vine-bumper', s.x, 0, s.z, 0, bumperScale(state, i)) : [],
    ),
  ]);
}

function walk(solids: Solid[], player: Player, input: Control, dt: number) {
  const inputLength = Math.hypot(input.x, input.z);
  player.moving = inputLength > 0.1;
  const factor = ((player.moving ? 3.65 : 0) * dt * (input.boost ?? 1)) / Math.max(1, inputLength);
  const beforeX = player.x,
    beforeZ = player.z;
  walkAgainstSolids(
    solids,
    player,
    Math.max(-7.37, Math.min(8.05, player.x + input.x * factor)),
    Math.max(-2.6, Math.min(2.45, player.z + input.z * factor)),
  );
  player.moving = Math.hypot(player.x - beforeX, player.z - beforeZ) > 0.0001;
  if (player.moving) player.facing = Math.atan2(input.x, input.z);
  const grounded = player.y <= propFloor(solids, player, 0) + 0.02 && player.velocity <= 0;
  jumpOnFoot(player, input.jump, grounded, 4.4, dt);
  player.velocity -= 13 * dt;
  const floor = propFloor(solids, player, 0);
  const rise = player.y + player.velocity * dt;
  player.y = ceiling(solids, player, rise);
  if (player.y < rise) player.velocity = 0;
  if (player.y < floor) {
    player.y = floor;
    player.velocity = 0;
  }
}

function passenger(player: Player, state: CartRun, offset: number) {
  player.x = state.x + offset;
  player.z = state.z + runningBoard.footZ;
  player.y = runningBoard.top;
  player.velocity = 0;
  player.airJumpUsed = false;
  player.moving = false;
  player.facing = Math.PI / 2;
}

function mountBoard(s: CartRun, p: Player, seat: number) {
  const side = p.x < s.x ? -1 : 1;
  if (p.y > 0.35) {
    const target = seat ? 0.37 : -0.37;
    if (Math.hypot(p.x - s.x - target, p.z - s.z - runningBoard.footZ) > 0.1)
      s.mounts[seat] = { side, leg: 5, hop: 0 };
    return;
  }
  s.mounts[seat] = { side, leg: p.z < s.z + 0.97 ? 1 : 3, hop: 0 };
}
function boardStep(s: CartRun, p: Player, seat: number, dt: number, solids: Solid[]) {
  const m = s.mounts[seat],
    offset = seat ? 0.37 : -0.37;
  if (m.leg === 0) {
    passenger(p, s, offset);
    return;
  }
  const edge = s.x + m.side * (0.93 + shoulderRadius),
    approach = s.z + runningBoard.z + runningBoard.depth / 2 + shoulderRadius + 0.03;
  if (m.leg !== 4) {
    const shuffle = m.leg === 5;
    const x = m.leg < 3 ? edge : s.x + offset,
      z = shuffle ? s.z + runningBoard.footZ : m.leg === 1 ? p.z : approach;
    const dx = x - p.x,
      dz = z - p.z,
      length = Math.hypot(dx, dz);
    if (length > 0.00001) {
      const part = Math.min(1, (3.1 * dt) / length);
      walkAgainstSolids(solids, p, p.x + dx * part, p.z + dz * part);
      p.facing = Math.atan2(dx, dz);
      p.moving = true;
    }
    if (Math.hypot(x - p.x, z - p.z) < 0.002) m.leg = shuffle ? 0 : m.leg + 1;
    return;
  }
  const duration = 0.52;
  m.hop = Math.min(1, m.hop + dt / duration);
  const u = m.hop,
    t = Math.max(0, (u - 0.22) / 0.78);
  p.y = 0.41 * u + 1.77 * u * (1 - u);
  p.velocity = (0.41 + 1.77 * (1 - 2 * u)) / duration;
  p.z = approach + (s.z + runningBoard.footZ - approach) * t;
  p.facing = Math.PI;
  p.moving = false;
  if (u === 1) {
    m.leg = 0;
    passenger(p, s, offset);
  }
}
export function laneInstruction(index: number) {
  return switches[index]?.lane === 0.62 ? 'front' : 'back';
}

export function stepCart(state: CartRun, seedInput: Control, fanInput: Control, delta: number) {
  if (state.won) return;
  const dt = Math.max(0, Math.min(delta, 0.05));
  const oldSeed = { ...state.seed },
    oldFan = { ...state.fan };
  state.growthTime.forEach((time, i) => {
    if (state.planted[i]) state.growthTime[i] = Math.min(1, time + dt);
  });
  const solids = freightSolids(state);
  if (!state.seedAboard) walk(solids, state.seed, seedInput, dt);
  if (!state.fanAboard) walk(solids, state.fan, fanInput, dt);

  if (seedInput.action && !state.seedAboard && state.seed.y < 0.25) {
    switches.forEach((spot, i) => {
      if (!state.planted[i] && distance(state.seed, spot) < 0.79) {
        state.planted[i] = true;
        state.growthTime[i] = 0;
      }
    });
  }
  const canBoard = (p: Player) =>
    p.velocity <= 0 &&
    (p.y < 0.25 || (Math.abs(p.y - 0.41) < 0.055 && Math.abs(p.z - state.z - runningBoard.z) < 0.36));
  if (
    !state.fanAboard &&
    fanInput.action &&
    distance(state.fan, { x: state.x, z: state.z + 0.25 }) < 1.04 + shoulderRadius - radius &&
    canBoard(state.fan)
  ) {
    state.fanAboard = true;
    mountBoard(state, state.fan, 1);
  }
  const atBoardingMark = state.next === switches.length && state.x >= boardingMark - 0.055;
  if (
    atBoardingMark &&
    !state.seedAboard &&
    seedInput.action &&
    distance(state.seed, state) < 1.03 + shoulderRadius - radius &&
    canBoard(state.seed)
  ) {
    state.seedAboard = true;
    mountBoard(state, state.seed, 0);
  }

  state.pause = Math.max(0, state.pause - dt);
  const boarding = state.mounts.some((m) => m.leg !== 0);
  const canSteer = state.fanAboard && state.pause === 0 && !boarding;
  if (canSteer && !state.seedAboard) {
    state.z = Math.max(-1, Math.min(1, state.z + fanInput.z * 2.2 * dt));
  }
  if (state.seedAboard && !boarding) state.z *= Math.max(0, 1 - dt * 5);
  const waiting = atBoardingMark && !state.seedAboard;
  const desiredSpeed = canSteer && fanInput.action && !waiting ? (state.seedAboard ? 4.35 : 2.55) : 0;
  state.speed += (desiredSpeed - state.speed) * Math.min(1, dt * (desiredSpeed > 0 ? 4.2 : 9.5));
  if (waiting || boarding || state.pause > 0) state.speed = 0;

  let nextX = state.x + dt * state.speed;
  const active = switches[state.next];
  if (active && state.speed > 0 && nextX >= active.crossing) {
    if (!state.planted[state.next] || Math.abs(state.z - active.lane) > laneTolerance) {
      state.fault = state.planted[state.next] ? 'wrong-side' : 'missing-vine';
      state.pause = 0.65;
      state.speed = 0;
      nextX = active.crossing;
    } else {
      state.next++;
      state.fault = null;
    }
  }

  state.x =
    state.next === switches.length && !state.seedAboard
      ? Math.min(nextX, boardingMark)
      : Math.min(nextX, dock);
  // Moving wagons and newly planted bumpers can make contact with an idle gardener.
  const moved = freightSolids(state);
  if (!state.seedAboard) walkAgainstSolids(moved, state.seed, state.seed.x, state.seed.z);
  if (!state.fanAboard) walkAgainstSolids(moved, state.fan, state.fan.x, state.fan.z);
  if (!state.seedAboard && !state.fanAboard)
    gardenerContact(moved, state.seed, state.fan, oldSeed, oldFan, false);
  if (state.fanAboard) boardStep(state, state.fan, 1, dt, moved);
  if (state.seedAboard) boardStep(state, state.seed, 0, dt, moved);
  if (state.fanAboard && !state.seedAboard)
    gardenerContact(moved, state.seed, state.fan, oldSeed, oldFan, true);
  state.won = state.seedAboard && state.fanAboard && state.x >= dock;
}

export function cartObjective(state: CartRun): [number, string] {
  if (state.won) return [4, 'Both gardeners made it with the seed tray.'];
  if (!state.fanAboard) return [1, 'Fan, board the cart. Seed, get ahead to the first switch.'];
  if (state.next < switches.length) {
    return [
      2,
      state.planted[state.next]
        ? `Vine ready. Fan, steer to the ${laneInstruction(state.next)} rail and push through.`
        : 'Seed, grow a bumper at the next switch. Fan, hold at the crossing.',
    ];
  }
  return state.seedAboard
    ? [3, 'Both aboard. Fan, keep the cart moving to the shelter.']
    : [3, 'The track is clear. Seed, board at the marked platform.'];
}
