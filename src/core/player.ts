export type Control = {
  x: number;
  z: number;
  action: boolean;
  jump: boolean;
  toolZ?: number;
  boost?: number;
};
export type Player = {
  x: number;
  z: number;
  y: number;
  velocity: number;
  jumpHeld: boolean;
  airJumpUsed?: boolean;
  grace?: number;
  buffer?: number;
  facing: number;
  rescues: number;
  moving: boolean;
};
export const neutral: Control = { x: 0, z: 0, action: false, jump: false };

// Short taps close to a landing survive the next simulation tick. Holding jump can never
// spend a second charge. Stepping off a ledge keeps the grounded jump briefly available.
export function jumpRequest(
  p: { jumpHeld: boolean; buffer?: number },
  down: boolean,
  grounded: boolean,
  airAvailable: boolean,
  dt: number,
  locked = false,
) {
  const tapped = down && !p.jumpHeld;
  p.jumpHeld = down;
  p.buffer = locked ? 0 : tapped ? 0.1 : Math.max(0, (p.buffer ?? 0) - dt);
  if (!p.buffer || !(grounded || airAvailable)) return false;
  p.buffer = 0;
  return true;
}
export function jumpOnFoot(
  p: Player,
  down: boolean,
  grounded: boolean,
  impulse: number,
  dt: number,
  locked = false,
) {
  p.grace = grounded ? 0.1 : Math.max(0, (p.grace ?? 0) - dt);
  if (grounded) p.airJumpUsed = false;
  const first = grounded || p.grace > 0;
  if (!jumpRequest(p, down, first, !p.airJumpUsed, dt, locked)) return;
  p.velocity = impulse;
  p.airJumpUsed = !first;
  p.grace = 0;
}
