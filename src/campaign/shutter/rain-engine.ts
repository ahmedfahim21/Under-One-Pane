import { clamp } from '../../core/math.ts';
import type { Control } from '../../core/player.ts';
import type { Passage } from '../workshop-state.ts';
type Pump = Extract<Passage, { chapter: 'shutter' }>;
export function pump(s: Pump, a: Control, b: Control, edge: boolean, dt: number) {
  if (s.latched) {
    s.closing = Math.min(1, s.closing + dt * 0.48);
    if (s.closing === 1) {
      s.checkpoint++;
      s.events++;
      s.finale = s.checkpoint === 3;
      if (!s.finale) {
        s.latched = false;
        s.closing = 0;
        s.left = 0;
        s.right = 0;
        s.valve = 0;
      }
    }
    return;
  }
  s.pumping = b.action;
  s.vent = Math.max(0, s.vent - dt);
  if (s.vent > 0) {
    s.pressure = Math.max(0.14, s.pressure - dt * 0.95);
    s.flow = 0;
    return;
  }
  s.pressure = clamp(s.pressure + dt * (b.action ? 0.27 : -0.38), 0, 1);
  if (s.pressure > 0.94) {
    s.vent = 1.05;
    s.flow = 0;
    s.left = Math.max(0, s.left - 0.045);
    s.right = Math.max(0, s.right - 0.045);
    s.faults++;
    s.notice = 'Relief valve open. Release the fan before the needle reaches red.';
    return;
  }
  s.valve = clamp(s.valve + a.x * dt * 1.8, -1, 1);
  s.flow = s.pressure * (a.action ? 1 : 0);
  const tilt = s.left - s.right;
  const jam = Math.abs(tilt) > 0.27;
  const left = s.valve < -0.32,
    right = s.valve > 0.32;
  const fill = 0.102 * s.flow * dt;
  if (left && (!jam || tilt < 0)) s.left = clamp(s.left + fill * (s.checkpoint === 1 ? 0.68 : 1), 0, 1);
  if (right && (!jam || tilt > 0)) s.right = clamp(s.right + fill * (s.checkpoint === 2 ? 0.62 : 1), 0, 1);
  if (a.action && Math.abs(s.valve) <= 0.32) {
    s.left = Math.max(0, s.left - dt * 0.012);
    s.right = Math.max(0, s.right - dt * 0.012);
  }
  s.notice = jam ? 'The sash is binding. Feed the lighter tank.' : '';
  if (
    edge &&
    s.left >= 0.81 &&
    s.right >= 0.81 &&
    Math.abs(tilt) < 0.085 &&
    s.pressure < 0.19 &&
    !s.pumping
  ) {
    s.latched = true;
    s.events++;
  }
}
