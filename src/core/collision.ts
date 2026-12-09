import type { Chapter } from '../campaign/types.ts';
import { box, prop, type Solid, type Face } from './solid.ts';
type Point = { x: number; y: number; z: number };
const walls: Record<Chapter, Solid[]> = {
  bridge: [
    box(6.12, -1.45, 2.25, 1.4, 2.35),
    box(6.12, -0.677, 0.73, 0.13, 1.76),
    ...[
      [-4.95, -2.45],
      [5.9, 2.26],
      [6.75, 2.32],
    ].map(([x, z]) => box(x, z, 0.61, 0.61, 0.34)),
    ...prop('root-planter', -3.6, 0, -0.85),
    ...prop('roof-vent', -6.22, 0, 2.45, Math.PI / 8),
    ...prop('maintenance-cart', -6.3, 0, -2.33, Math.PI / 5),
    ...prop('bridge-latch', 3.09, 0, -0.38, -Math.PI / 6),
    ...[-1, 1].map((sign) => box(4.9 * sign, -3.02, 4.8, 0.12, 0.77)),
    ...[-1, 1].map((sign) => box(4.9 * sign, 0, 4.8, 6.2, 0, -6.2)),
  ],
  cart: [
    box(7.68, -2.04, 1.9, 0.46, 2.155),
    ...prop('station-door', 7.68, 0, -1.74),
    ...prop('track-sign', -5.28, 0.75, -2.47, 0.16),
    ...prop('wind-spinner', 6.39, 0, -2.41),
    box(0.75, -2.72, 14.88, 0.12, 0.48),
    ...[5.6, 7].map((x) => box(x, -1.96, 0.22, 0.22, 0.93)),
    ...[-2.56, 0.21, 3.03].flatMap((x) => prop('cart-switch', x, 0, -1.3, -0.35)),
  ],
  shutter: [
    box(1.92, -2.44, 6.7, 0.16, 3.31),
    box(5, 0.02, 0.96, 0.66, 0.28),
    box(5, 0.02, 0.87, 0.58, 0.359, 0.28),
    box(1.62, -0.65, 1.22, 1, 1.65, 1.54),
    box(1.1, -1, 0.1, 0.1, 1.6),
    box(2.13, -1, 0.1, 0.1, 1.6),
  ],
};
for (const chapter of ['bridge', 'shutter', 'cart'] as const) {
  for (const x of [-8.8, -2.8, 3.2, 9.2]) {
    if (chapter === 'bridge' && x === -2.8) continue;
    walls[chapter].push(...prop('curved-pipe-assembly', x, -0.3, -3.3, 0.35));
  }
}
export const radius = 0.19,
  shoulderRadius = 0.30,
  bodyHeight = 1.12;
const skin = 1e-7;
export function chapterSolids(c: Chapter, moving: Solid[] = []) {
  return moving.length ? walls[c].concat(moving) : walls[c];
}
type World = Chapter | readonly Solid[];
const geometry = (world: World) => (typeof world === 'string' ? walls[world] : world);
function contains(b: Solid, p: { x: number; z: number }, padding: number) {
  return b.faces.every((f) => f.x * p.x + f.z * p.z < f.limit + padding - skin);
}
// Clip a line against each outward plane. The first entering face is also the slide normal.
function clip(b: Solid, x: number, z: number, dx: number, dz: number, padding: number) {
  let near = -Infinity,
    far = Infinity,
    face: Face | undefined;
  for (const f of b.faces) {
    const gap = f.limit + padding - f.x * x - f.z * z,
      v = f.x * dx + f.z * dz;
    if (Math.abs(v) < 1e-10) {
      if (gap <= 0) return;
      continue;
    }
    const t = gap / v;
    if (v < 0 && t > near) {
      near = t;
      face = f;
    }
    if (v > 0) far = Math.min(far, t);
    if (near >= far) return;
  }
  if (face) return { near, far, face };
}
// Soles can come close to a low sill. A chest-high fitting must clear the
// coat and backpack, which are wider than the boots on both gardener rigs.
function sideClearance(b: Solid, p: Point) {
  return b.top > p.y + 0.25 && b.bottom < p.y + 1.03 ? shoulderRadius : radius;
}
function separate(p: Point, solids: readonly Solid[]) {
  // A moving prop or an old checkpoint can put the body inside several touching slices.
  // Find the shortest path out of their union instead of bouncing between slice boundaries.
  const overlapping = solids.filter((b) => contains(b, p, sideClearance(b, p)));
  if (!overlapping.length) return;
  let distance = Infinity,
    nx = 0,
    nz = 0;
  for (const solid of overlapping)
    for (const normal of solid.faces) {
      let end = 0;
      const intervals = solids
        .map((b) => clip(b, p.x, p.z, normal.x, normal.z, sideClearance(b, p)))
        .filter((v): v is NonNullable<typeof v> => v !== undefined && v.far >= 0)
        .sort((a, b) => a.near - b.near);
      for (const interval of intervals) {
        if (interval.near > end + skin) break;
        end = Math.max(end, interval.far);
      }
      if (end < distance) {
        distance = end;
        nx = normal.x;
        nz = normal.z;
      }
    }
  if (Number.isFinite(distance)) {
    p.x += nx * (distance + skin * 4);
    p.z += nz * (distance + skin * 4);
  }
}
export function walkAgainstSolids(world: World, p: Point, x: number, z: number) {
  let dx = x - p.x,
    dz = z - p.z;
  const nearby = geometry(world).filter(
    (b) => p.y < b.top - (b.step ?? 0.001) && p.y + bodyHeight > b.bottom + skin,
  );
  separate(p, nearby);
  for (let n = 0; n < 4 && Math.hypot(dx, dz) > skin; n++) {
    let time = 1,
      normal: Face | undefined;
    for (const b of nearby) {
      const hit = clip(b, p.x, p.z, dx, dz, sideClearance(b, p));
      if (hit && hit.near >= -skin && hit.near < time && hit.far > 0) {
        time = Math.max(0, hit.near);
        normal = hit.face;
      }
    }
    p.x += time * dx;
    p.z += time * dz;
    if (!normal) break;
    p.x += normal.x * skin * 2;
    p.z += normal.z * skin * 2;
    dx *= 1 - time;
    dz *= 1 - time;
    const inward = dx * normal.x + dz * normal.z;
    dx -= normal.x * inward;
    dz -= normal.z * inward;
  }
}
export function propFloor(world: World, p: Point, base: number) {
  for (const b of geometry(world))
    if (p.y >= b.top - (b.step ?? 0.001) && contains(b, p, radius - 0.002)) base = Math.max(base, b.top);
  return base;
}
export function ceiling(world: World, p: Point, next: number) {
  if (next <= p.y) return next;
  for (const b of geometry(world)) {
    const stop = b.bottom - bodyHeight;
    if (stop >= p.y - skin && stop < next && contains(b, p, radius - 0.002)) next = stop;
  }
  return next;
}
export function cameraFraction(world: World, eye: Point, camera: Point) {
  let nearest = 1;
  const dx = camera.x - eye.x,
    dy = camera.y - eye.y,
    dz = camera.z - eye.z;
  for (const b of geometry(world)) {
    let enter = -Infinity,
      exit = Infinity;
    if (Math.hypot(dx, dz) > skin) {
      const hit = clip(b, eye.x, eye.z, dx, dz, 0.12);
      if (!hit) continue;
      enter = hit.near;
      exit = hit.far;
    } else if (!contains(b, eye, 0.12)) continue;
    if (Math.abs(dy) < skin) {
      if (eye.y < b.bottom - 0.12 || eye.y > b.top + 0.12) continue;
    } else {
      const a = (b.bottom - 0.12 - eye.y) / dy,
        h = (b.top + 0.12 - eye.y) / dy;
      enter = Math.max(enter, Math.min(a, h));
      exit = Math.min(exit, Math.max(a, h));
    }
    if (enter > 0 && enter <= exit) nearest = Math.min(nearest, Math.max(0, enter - 0.012));
  }
  return nearest;
}

// Sweep the relative path too: two opposite dashes can swap sides in a single simulation tick.
export function gardenerContact(world: World, a: Point, b: Point, oldA: Point, oldB: Point, lockedB = false) {
  if (Math.abs(a.y - b.y) >= bodyHeight) return;
  const startX = oldB.x - oldA.x,
    startZ = oldB.z - oldA.z,
    endX = b.x - a.x,
    endZ = b.z - a.z;
  const dx = endX - startX,
    dz = endZ - startZ,
    size = radius * 2;
  let nx = endX,
    nz = endZ;
  const speed = dx * dx + dz * dz,
    along = startX * dx + startZ * dz;
  const disc = along * along - speed * (startX * startX + startZ * startZ - size * size);
  if (speed > skin && disc >= 0 && along < 0) {
    const t = (-along - Math.sqrt(disc)) / speed;
    if (t >= 0 && t <= 1 && Math.abs((oldA.y - oldB.y) * (1 - t) + (a.y - b.y) * t) < bodyHeight) {
      nx = startX + t * dx;
      nz = startZ + t * dz;
    }
  }
  const length = Math.hypot(nx, nz);
  if (!length) {
    nx = 1;
    nz = 0;
  } else {
    nx /= length;
    nz /= length;
  }
  const lost = () => Math.max(0, size - (b.x - a.x) * nx - (b.z - a.z) * nz);
  const overlap = lost();
  if (overlap < skin) return;
  const push = (p: Point, dist: number) => walkAgainstSolids(world, p, p.x + nx * dist, p.z + nz * dist);
  push(a, -overlap * (lockedB ? 1 : 0.5));
  if (!lockedB) push(b, lost());
  if (lost() > skin) push(a, -lost());
}
