import { clamp as limit } from '../../core/math.ts';
import type { Control } from '../../core/player.ts';
import type { WorkResult as Result } from '../types.ts';
export function descent() {
  return { distance: 0, speed: 0, heat: 0, coolant: 1, weight: 0, brake: false, stopped: false };
}
export function descend(r: ReturnType<typeof descent>, a: Control, b: Control, dt: number): Result {
  r.brake = b.action;
  r.weight = limit(r.weight + a.x * dt * 1.45, -1, 1);
  const cooling = a.action && r.coolant > 0.015;
  r.coolant = limit(r.coolant + dt * (cooling ? -0.17 : 0.087), 0, 1);
  r.heat = limit(r.heat + dt * ((r.brake ? r.speed * 0.07 : 0) - (cooling ? 0.38 : 0.055)), 0, 1);
  const curve = Math.sin(r.distance * 0.115);
  const strain = Math.abs(r.weight + curve * 0.86) * r.speed;
  r.speed = limit(
    r.speed + dt * (0.6 + 0.33 * Math.sin(r.distance * 0.17) - (r.brake ? (r.heat > 0.87 ? 0.31 : 1.95) : 0)),
    0,
    4.8,
  );
  r.distance += r.speed * dt;
  r.stopped = r.distance >= 75 && r.distance <= 81 && r.speed < 0.18 && r.brake;
  if (r.stopped && a.jump) return 'complete';
  if (r.distance > 81 || strain > 2.95) {
    r.distance = Math.max(0, Math.floor((r.distance - 1) / 24) * 24);
    r.speed = 0;
    r.heat = 0.15;
    r.weight = 0;
    return 'retry';
  }
  return 'working';
}
