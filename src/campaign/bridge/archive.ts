import { clamp } from '../../core/math.ts';
import type { Control } from '../../core/player.ts';
import type { Passage } from '../workshop-state.ts';
const archiveBays = [
  { height: 2.02, lowFirst: true, shift: 0 },
  { height: 2.85, lowFirst: false, shift: 0.35 },
  { height: 1.25, lowFirst: true, shift: -0.25 },
  { height: 2.5, lowFirst: false, shift: -0.22 },
];
export function furniture(bay: number) {
  const setup = archiveBays[Math.min(3, bay)];
  return [
    { x: -1.65 + setup.shift, y: setup.lowFirst ? 0.83 : 3.15, r: 0.85 },
    { x: 0.78 - setup.shift, y: setup.lowFirst ? 3.15 : 0.83, r: 0.91 },
  ];
}
export function drawerHeight(bay: number) {
  return archiveBays[Math.min(3, bay)].height;
}
export const root = { x: -4, y: 1.12 },
  handle = { x: 3.6, y: 2.02 };
// Each suggested line clears the two drums with room for the growing stem.
const archiveRoutes = archiveBays.map((_, bay) => [
  ...furniture(bay).map(drum => ({
    x: drum.x,
    y: drum.y + (drum.y < 2 ? drum.r + 0.48 : -drum.r - 0.5),
  })),
  { x: handle.x, y: drawerHeight(bay) },
]);
export const archiveRoute = (bay: number) => archiveRoutes[Math.min(3, bay)];
export function nextArchiveMark(bay: number, x: number) {
  const [first, second] = archiveRoute(bay);
  return x < first.x - 0.04 ? 0 : x < second.x - 0.04 ? 1 : 2;
}
type Vine = Extract<Passage, { chapter: 'bridge' }>;
export function vineTip(s: Vine) {
  return s.points[s.points.length - 1];
}
type Point = { x: number; y: number };
type Drum = ReturnType<typeof furniture>[number];

export const drawerBody = { x: 0.26, y: -0.18, width: 0.9, height: 0.33 };
const cargoProfile = [
  { left: drawerBody.x - drawerBody.width / 2, right: drawerBody.x + drawerBody.width / 2,
    bottom: drawerBody.y - drawerBody.height / 2, top: drawerBody.y + drawerBody.height / 2 },
  // Tops of the seven tilted envelopes, and the brass ring on the front.
  { left: -0.01, right: 0.59, bottom: -0.11, top: 0.197 },
  { left: -0.183, right: 0.183, bottom: -0.183, top: 0.183 },
];
const rim = 0.025;
const step = 0.055;

// Vertical space available to the full drawer as its handle traverses this x interval.
function handleSpace(fromX: number, toX: number, drums: Drum[]) {
  let floor = -cargoProfile[0].bottom, ceiling = Infinity;
  for (const drum of drums) {
    for (const part of cargoProfile) {
      const dx = Math.max(0, Math.min(fromX, toX) + part.left - drum.x,
        drum.x - Math.max(fromX, toX) - part.right);
      if (dx >= drum.r + rim) continue;
      const dy = Math.sqrt((drum.r + rim) ** 2 - dx ** 2);
      if (drum.y < 2) floor = Math.max(floor, drum.y + dy - part.bottom);
      else ceiling = Math.min(ceiling, drum.y - dy - part.top);
    }
  }
  return { floor, ceiling };
}

function returnStep(s: Vine, drums: Drum[]) {
  const here = vineTip(s), next = s.points[s.points.length - 2];
  const room = handleSpace(here.x, next.x, drums);
  const span = Math.max(0, next.x - root.x);
  const lift = clamp(s.drawerLift, -span, span);
  const blocked = Math.min(here.y + s.drawerLift, next.y + lift) < room.floor - 1e-8 ||
    Math.max(here.y + s.drawerLift, next.y + lift) > room.ceiling + 1e-8;
  return { lift, blocked };
}

// The leading edge and the trailing edge can be alongside different drums.
// Tell the fan operator which clearance the next step actually needs.
export function reelWind(s: Vine) {
  const tip = vineTip(s), next = s.points[Math.max(0, s.points.length - 2)];
  const room = handleSpace(tip.x, next.x, furniture(s.checkpoint));
  const minLift = room.floor - Math.min(tip.y, next.y);
  const maxLift = room.ceiling - Math.max(tip.y, next.y);
  if (minLift > -0.06 && s.drawerLift < maxLift - 0.08) return -1;
  if (maxLift < 0.06 && s.drawerLift > minLift + 0.08) return 1;
  if (s.drawerLift < minLift) return -1;
  if (s.drawerLift > maxLift) return 1;
  return 0;
}

// Flex the last length of stem into the handle, leaving the planted end fixed.
// A bent segment rests against a drum rim rather than passing through it.
export function attachedVinePoint(s: Vine, index: number, drums: Drum[]): Point {
  const p = s.points[index], last = s.points.length - 1;
  if (!s.hooked || !index) return p;
  if (index === last) return { x: p.x, y: p.y + s.drawerLift };
  const endX = s.points[last].x, span = Math.min(1.35, endX - root.x);
  if (span <= 0 || endX - p.x >= span) return p;
  const u = clamp(1 - (endX - p.x) / span, 0, 1);
  let y = p.y + s.drawerLift * u * u * (3 - 2 * u);
  for (const drum of drums) {
    const radius = drum.r + rim + 0.068;
    const dx = Math.max(0, Math.abs(p.x - drum.x) - step);
    if (dx >= radius) continue;
    const dy = Math.sqrt(radius * radius - dx * dx);
    if (drum.y < 2) y = Math.max(y, Math.min(p.y, drum.y + dy));
    else y = Math.min(y, Math.max(p.y, drum.y - dy));
  }
  return { x: p.x, y };
}
function clipsDrum(a: Point, b: Point, drum: Drum) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const u = clamp(((drum.x - a.x) * dx + (drum.y - a.y) * dy) / (dx * dx + dy * dy), 0, 1);
  return Math.hypot(drum.x - a.x - dx * u, drum.y - a.y - dy * u) < drum.r + rim + 0.068;
}

export function grow(s: Vine, a: Control, b: Control, dt: number) {
  s.wind = b.action ? b.z : 0;
  s.angle = clamp(s.angle + (b.action ? -b.z * 1.5 : 0) * dt, -1.12, 1.12);
  const drums = furniture(s.checkpoint);
  if (s.hooked) {
    const p = vineTip(s);
    const room = handleSpace(p.x, p.x, drums);
    const lift = s.drawerLift + ((b.action ? -b.z * 0.64 : 0) - s.drawerLift) * Math.min(1, dt * 4);
    s.drawerLift = clamp(lift, room.floor - p.y, room.ceiling - p.y);
    if (s.notice && s.points.length > 1 && !returnStep(s, drums).blocked) s.notice = '';
  } else s.drawerLift = 0;
  if (a.jump) {
    s.length += dt * 1.7;
    while (s.length >= step && s.points.length > 1) {
      if (s.hooked) {
        const { lift, blocked } = returnStep(s, drums);
        if (blocked) {
          s.length %= step;
          s.notice = 'Drawer caught on a drum. Stop pulling and adjust the wind.';
          return;
        }
        s.drawerLift = lift;
      }
      s.points.pop();
      s.length -= step;
    }
    s.length %= step;
    if (s.hooked && s.points.length === 1) {
      s.checkpoint++;
      s.finale = s.checkpoint === 4;
      s.hooked = false;
      s.angle = 0;
      s.events++;
    }
    if (!s.hooked) s.notice = '';
    return;
  }
  if (!a.action || s.hooked) return;
  s.length += dt * 0.85;
  while (s.length >= step) {
    s.length -= step;
    const p = vineTip(s),
      x = p.x + step * Math.cos(s.angle),
      y = p.y + step * Math.sin(s.angle);
    if (
      y < 0.3 ||
      y > 4 ||
      x > 4.05 ||
      drums.some((o) => clipsDrum(p, { x, y }, o))
    ) {
      if (!s.notice) s.faults++;
      s.notice = 'The tip is pressed against the frame. Rewind a little and change its angle.';
      return;
    }
    s.notice = '';
    s.points.push({ x, y });
    if (Math.hypot(x - handle.x, y - drawerHeight(s.checkpoint)) < 0.24) {
      // Seat the growing end in the stationary ring before starting the return trip.
      const dx = handle.x - x, dy = drawerHeight(s.checkpoint) - y;
      const pieces = Math.ceil(Math.hypot(dx, dy) / step);
      for (let j = 1; j <= pieces; j++) s.points.push({ x: x + dx * j / pieces, y: y + dy * j / pieces });
      s.hooked = true;
      s.drawerLift = 0;
      s.events++;
      return;
    }
  }
}
