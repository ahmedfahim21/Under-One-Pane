import { jumpOnFoot } from '../../core/player.ts';
import { prop, type Solid } from '../../core/solid.ts';
import {
  gardenerContact,
  ceiling,
  chapterSolids,
  propFloor,
  walkAgainstSolids,
} from '../../core/collision.ts';
import type { Control, Player } from '../../core/player.ts';

export const footholds = [
  { x: -2.54, y: 0.56, socketX: -3.74, socketY: 0 },
  { x: -1.18, y: 1.1, socketX: -2.54, socketY: 0.56 },
  { x: 0.17, y: 1.65, socketX: -1.18, socketY: 1.1 },
] as const;
export const ladderLane = -0.65;
export const crankSpot = { x: -4.53, z: 1.22 };
export const latchSpot = { x: 1.62, y: 1.65, z: ladderLane };
export const planterSpots = { seed: { x: 5.0, z: -0.72 }, fan: { x: 5.0, z: 0.75 } };
export const openingBand = [0.52, 0.83] as const;

export function terraceGardener(x: number, z: number): Player {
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

export function newShutterRun() {
  return {
    seed: terraceGardener(-4.1, ladderLane),
    fan: terraceGardener(-4.91, 1.34),
    grown: 0,
    leafTime: 1,
    opening: 0,
    bracing: false,
    secured: false,
    planted: 0,
    won: false,
  };
}

export type ShutterRun = ReturnType<typeof newShutterRun>;

function near(p: { x: number; z: number }, spot: { x: number; z: number }, radius: number) {
  return Math.hypot(p.x - spot.x, p.z - spot.z) < radius;
}

export function leafScale(s: ShutterRun, i: number) {
  const t = i === s.grown - 1 ? Math.min(1, s.leafTime * 4.1) : 1;
  return 0.06 + 0.94 * t * t * (3 - 2 * t);
}
export function shutterSolids(state: ShutterRun) {
  return chapterSolids('shutter', [
    ...prop('shutter-crank', crankSpot.x, 0, crankSpot.z - 0.18, state.opening * 1.8),
    ...prop('shutter-slats', 1.6, 1.81 + state.opening * 0.48, -1.4),
    ...footholds
      .slice(0, state.grown)
      .flatMap((s, i) => prop('vine-step', s.x, s.y - leafHeight, ladderLane, 0, leafScale(state, i))),
  ]);
}
export const leafHeight = prop('vine-step', 0, 0, 0).at(-1)!.top;

export function walkTerrace(solids: Solid[], p: Player, input: Control, dt: number, bracing = false) {
  const floor = propFloor(solids, p, 0);
  const onFloor = Math.abs(p.y - floor) < 0.035 && p.velocity <= 0;
  const length = Math.hypot(input.x, input.z);
  p.moving = length > 0.1 && !bracing;
  const move = ((p.moving ? 3.45 : 0) * dt * (input.boost ?? 1)) / Math.max(1, length);
  const fromX = p.x,
    fromZ = p.z;
  walkAgainstSolids(
    solids,
    p,
    Math.max(-6.25, Math.min(5.9, p.x + input.x * move)),
    Math.max(-2.45, Math.min(2.45, p.z + input.z * move)),
  );
  p.moving = Math.hypot(p.x - fromX, p.z - fromZ) > 0.0001;
  if (p.moving) p.facing = Math.atan2(input.x, input.z);
  jumpOnFoot(p, input.jump, onFloor, 5.08, dt, bracing);
  if (bracing) p.facing = Math.PI / 2;
  p.velocity -= 12.1 * dt;
  const landing = propFloor(solids, p, 0);
  const rise = p.y + p.velocity * dt;
  const next = ceiling(solids, p, rise);
  if (next < rise) p.velocity = 0;
  if (p.velocity <= 0 && p.y >= landing - 0.035 && next <= landing) {
    p.velocity = 0;
    p.y = landing;
  } else {
    p.y = Math.max(0, next);
    if (p.y === 0) p.velocity = 0;
  }
}

export function canSecure(state: ShutterRun) {
  return (
    state.grown === footholds.length &&
    state.opening >= openingBand[0] &&
    state.opening <= openingBand[1] &&
    near(state.seed, latchSpot, 0.54) &&
    Math.abs(state.seed.y - latchSpot.y) < 0.24
  );
}

export function stepShutter(state: ShutterRun, seed: Control, fan: Control, delta: number) {
  if (state.won) return;
  const dt = Math.max(0, Math.min(delta, 0.05));
  state.bracing = !state.secured && fan.action && near(state.fan, crankSpot, 0.84) && state.fan.y < 0.2;
  if (!state.secured) {
    state.opening = Math.min(1, Math.max(0, state.opening + dt * (state.bracing ? 0.54 : -0.31)));
  }
  const oldSeed = { ...state.seed },
    oldFan = { ...state.fan };
  // Carry a boot already standing on the newest shoot as its contact surface grows.
  if (state.grown && state.leafTime < 1 / 4.1) {
    const index = state.grown - 1,
      leaf = footholds[index],
      old = leafScale(state, index);
    const oldShape = prop('vine-step', leaf.x, leaf.y - leafHeight, ladderLane, 0, old);
    state.leafTime = Math.min(1 / 4.1, state.leafTime + dt);
    const ratio = leafScale(state, index) / old,
      baseY = leaf.y - leafHeight;
    for (const p of [state.seed, state.fan]) {
      if (p.velocity === 0 && Math.abs(propFloor(oldShape, p, -Infinity) - p.y) < 0.001)
        p.y = baseY + (p.y - baseY) * ratio;
    }
  }
  const solids = shutterSolids(state);
  walkTerrace(solids, state.seed, seed, dt);
  walkTerrace(solids, state.fan, fan, dt, state.bracing);
  gardenerContact(solids, state.seed, state.fan, oldSeed, oldFan, state.bracing);

  const next = footholds[state.grown];
  if (
    next &&
    seed.action &&
    near(state.seed, { x: next.socketX, z: ladderLane }, 0.52) &&
    Math.abs(state.seed.y - next.socketY) < 0.22
  ) {
    state.grown++;
    state.leafTime = 0;
  }
  if (seed.action && !state.secured && canSecure(state)) {
    state.secured = true;
    state.bracing = false;
    state.opening = 0;
  }

  const together =
    state.secured &&
    seed.action &&
    fan.action &&
    state.seed.y < 0.28 &&
    state.fan.y < 0.28 &&
    near(state.seed, planterSpots.seed, 0.58) &&
    near(state.fan, planterSpots.fan, 0.58);
  state.planted = together ? Math.min(1, state.planted + dt / 0.52) : 0;
  state.won = state.planted === 1;
}

export function shutterObjective(state: ShutterRun): [number, string] {
  if (state.won) return [4, 'You saved the seed tray and planted the first seeds.'];
  if (state.secured) return [3, 'Meet at the planter and hold both tool buttons to plant.'];
  if (state.grown < footholds.length) return [1, 'Seed, grow and climb the footholds. Fan, take the crank.'];
  return [2, 'Fan, keep the needle in the marked band. Seed, secure the shutter.'];
}
