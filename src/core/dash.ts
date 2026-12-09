import type { Control } from './player.ts';
export function newDash() {
  return { dash: 0, cooldown: 0, held: false, dx: 0, dz: 1 };
}
export function applyDash(
  v: ReturnType<typeof newDash>,
  input: Control,
  held: boolean,
  enabled: boolean,
  dt: number,
): Control {
  v.cooldown = Math.max(0, v.cooldown - dt);
  v.dash = Math.max(0, v.dash - dt);
  const length = Math.hypot(input.x, input.z);
  if (enabled && held && !v.held && !v.cooldown && length > 0.15) {
    v.dx = input.x / length;
    v.dz = input.z / length;
    v.dash = 0.19;
    v.cooldown = 0.72;
  }
  v.held = held;
  return enabled && v.dash ? { ...input, x: v.dx, z: v.dz, boost: 2.8 } : input;
}
