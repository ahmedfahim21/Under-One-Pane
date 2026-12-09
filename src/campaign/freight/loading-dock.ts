import { clamp } from '../../core/math.ts';
import type { Control } from '../../core/player.ts';
import type { Passage } from '../workshop-state.ts';
export const shelves = [
  { x: -3.85, y: 0.55 },
  { x: -1.85, y: 1.05 },
  { x: -3.05, y: 1.52 },
];
type Dock = Extract<Passage, { chapter: 'cart' }>;
export function hookX(s: Dock) {
  return s.trolley + Math.sin(s.swing) * (4.1 - s.height);
}
export function loadingStop(s: Dock) {
  return [1.25, 2.65, 3.9][(s.loaded + s.checkpoint) % 3];
}
export function berth(s: Dock) {
  return s.cart + [-0.62, 0, 0.62][Math.min(2, s.loaded)];
}

export function load(s: Dock, a: Control, b: Control, edge: boolean, dt: number) {
  s.braking = b.action;
  s.velocity += dt * (b.x * 3.7 - 0.34 - s.velocity * (b.action ? 12 : 1.35));
  s.cart = clamp(s.cart + s.velocity * dt, 1, 4.15);
  let nextX = clamp(s.trolley + a.x * 1.36 * dt, -4.3, 4.8);
  if (s.held && s.height < 2.38 && s.trolley < -0.32 && nextX >= -0.32) {
    nextX = -0.321;
    s.notice = 'Lift the crate above the quay wall.';
  } else if (s.held) s.notice = '';
  s.trolley = nextX;
  s.swingV += (-4.3 * s.swing - 1.35 * s.swingV - a.x * 0.52) * dt;
  s.swing = clamp(s.swing + s.swingV * dt, -0.44, 0.44);
  s.height = clamp(s.height - a.z * 1.22 * dt, 0.4, 3.9);
  if (s.drop > 0) {
    s.drop = Math.max(0, s.drop - dt);
    return;
  }
  if (s.loaded === 3) {
    const dest = s.checkpoint % 2 === 0 ? 1.05 : 4.1;
    if (Math.abs(s.cart - dest) < 0.24 && s.braking && Math.abs(s.velocity) < 0.17 && edge) {
      s.checkpoint++;
      s.loaded = 0;
      s.events++;
      s.finale = s.checkpoint === 3;
    }
    return;
  }
  if (!edge) return;
  const shelf = shelves[s.loaded],
    x = hookX(s);
  if (!s.held) {
    if (Math.abs(x - shelf.x) < 0.37 && Math.abs(s.height - shelf.y - 0.4) < 0.36) {
      s.held = true;
      s.events++;
      s.notice = '';
    } else s.notice = 'Bring the hook down to the brass eye on the crate.';
    return;
  }
  if (
    Math.abs(s.cart - loadingStop(s)) < 0.32 &&
    Math.abs(x - berth(s)) < 0.46 &&
    Math.abs(s.height - 1.2) < 0.41 &&
    s.braking &&
    Math.abs(s.velocity) < 0.22
  ) {
    s.loaded++;
    s.events++;
    s.held = false;
    s.notice = '';
  } else {
    s.held = false;
    s.drop = 0.95;
    s.dropX = x;
    s.dropY = s.height;
    s.faults++;
    s.notice = 'The safety sling caught it. Pick the crate back up at its shelf.';
  }
}
