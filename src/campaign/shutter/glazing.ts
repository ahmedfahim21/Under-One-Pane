import { clamp as limit } from '../../core/math.ts';
import type { Control } from '../../core/player.ts';
import type { WorkResult as Result } from '../types.ts';
export const cracks = [
  [
    [0.16, 2.75],
    [1.24, 2.44],
    [0.92, 1.77],
    [1.73, 1.34],
    [1.53, 0.71],
  ],
  [
    [-2.51, 2.86],
    [-1.86, 2.34],
    [-2.12, 1.95],
    [-1.27, 1.67],
    [-1.48, 0.98],
  ],
  [
    [-0.91, 3.41],
    [-0.22, 2.96],
    [-0.55, 2.51],
    [0.18, 2.12],
    [0.05, 1.55],
  ],
] as const;
export function glazing() {
  return { pane: 0, segment: 0, bead: 0, x: 0, y: 2, joined: false };
}
export function seal(g: ReturnType<typeof glazing>, a: Control, b: Control, dt: number): Result {
  g.x = limit(g.x + a.x * dt * 1.16, -3.25, 3.25);
  g.y = limit(g.y - b.z * dt * 1.12, 0.36, 3.85);
  const path = cracks[g.pane],
    p = path[g.segment],
    q = path[g.segment + 1];
  const dx = q[0] - p[0],
    dy = q[1] - p[1],
    length = Math.hypot(dx, dy);
  const targetX = p[0] + dx * g.bead,
    targetY = p[1] + dy * g.bead;
  g.joined = a.action && b.action && Math.hypot(g.x - targetX, g.y - targetY) < 0.245;
  if (!g.joined) return 'working';
  g.bead = Math.min(1, g.bead + (dt * 0.53) / length);
  if (g.bead < 1) return 'working';
  g.bead = 0;
  g.segment++;
  if (g.segment < path.length - 1) return 'working';
  g.segment = 0;
  g.pane++;
  return g.pane === cracks.length ? 'complete' : 'saved';
}
