import { eighth, barScore } from '../../src/campaign/shutter/carillon.ts';
import { species, specimens, flowerPosition, pressPerch } from '../../src/campaign/expeditions/pollinator.ts';
import {
  lines,
  junctions,
  sidings,
  otherEnd,
  railLength,
  jointDistance,
  brakeRate,
} from '../../src/campaign/expeditions/rail-grid.ts';
import { intakes, submerged } from '../../src/campaign/expeditions/diving-bell.ts';

const idle = () => ({ x: 0, z: 0, action: false, jump: false });
const aim = (n, tolerance = 0.12) => (Math.abs(n) > tolerance ? Math.sign(n) : 0);
function flyPilot(s, a, b) {
  // Donor masks are linearly independent. Compare the current genome to the request,
  // then visit the required flowers in the shortest geometric tour back to the press.
  const required = [];
  for (let bits = 0; bits < 64; bits++) {
    const flowers = species.map((_, i) => i).filter((i) => bits & (1 << i));
    if (flowers.reduce((n, i) => n ^ species[i].mask, s.pollen) === specimens[s.page]) {
      required.push(...flowers);
      break;
    }
  }
  function route(x, z, remaining) {
    if (!remaining.length) return { length: Math.hypot(x, z), i: -1 };
    let best = { length: Infinity, i: -1 };
    for (const i of remaining) {
      const f = species[i],
        len =
          Math.hypot(x - f.x, z - f.z) +
          route(
            f.x,
            f.z,
            remaining.filter((k) => k !== i),
          ).length;
      if (len < best.length) best = { length: len, i };
    }
    return best;
  }
  const i = route(s.x, s.z, required).i,
    p = i < 0 ? pressPerch : flowerPosition(i, s.clock);
  const dx = p.x - s.x,
    dz = p.z - s.z,
    dist = Math.hypot(dx, dz);
  a.x = dx / Math.max(1, dist);
  a.z = dz / Math.max(1, dist);
  const diff = Math.atan2(dx, dz) - s.heading;
  b.action = dist > 1.38 && Math.abs(Math.atan2(Math.sin(diff), Math.cos(diff))) < 0.72;
  b.jump = !b.action;
  a.action = dist < 1.68 && !s.held && s.landed;
}
function railPilot(s, a, b) {
  const options = sidings(s.node);
  if (s.edge >= 0) {
    const remaining = jointDistance(s) - s.travel;
    const near = remaining < 0.45;
    b.action =
      !s.tripped && (s.spliced || (!near && remaining > (s.speed * s.speed) / (2 * brakeRate) + 0.22));
    if (!s.spliced && near) {
      a.x = aim((s.edge % 2 ? 0.72 : -0.72) - s.wheel, 0.06);
      a.action = true;
    }
    return;
  }
  // Find an unlit stretch with the least dead running, or return to the substation.
  const queue = [{ node: s.node, path: [], dist: 0 }],
    visited = new Set();
  let edge;
  while (queue.length) {
    queue.sort((a, b) => a.dist - b.dist);
    const p = queue.shift();
    if (visited.has(p.node)) continue;
    visited.add(p.node);
    if (s.lit === (1 << lines.length) - 1 && p.node === 0) {
      edge = p.path[0];
      break;
    }
    const available = sidings(p.node),
      fresh = available.filter((i) => !(s.lit & (1 << i)));
    if (fresh.length) {
      edge =
        p.path[0] ??
        fresh.sort((i, j) => sidings(otherEnd(i, p.node)).length - sidings(otherEnd(j, p.node)).length)[0];
      break;
    }
    for (const i of available)
      queue.push({ node: otherEnd(i, p.node), path: [...p.path, i], dist: p.dist + railLength(i) });
  }
  const index = options.indexOf(edge);
  if (s.choice !== index) a.x = s.lever ? 0 : 1;
  else a.action = b.action = true;
}
function divePilot(s, a, b) {
  const sites = intakes.map((v, i) => ({ v, i })).filter(({ i }) => submerged(s, i));
  const site =
    s.grip >= 0
      ? { v: intakes[s.grip], i: s.grip }
      : sites.sort((p, q) => Math.hypot(s.x - p.v.x, s.y - p.v.y) - Math.hypot(s.x - q.v.x, s.y - q.v.y))[0];
  const v = site?.v || { x: 0, y: 1 },
    dx = v.x - s.x,
    dy = v.y - s.y;
  const grip = s.grip >= 0 || Math.hypot(dx, dy) < 1.2;
  a.x = aim(dx);
  a.z = aim(dy);
  a.action = grip;
  if (grip && v.kind === 'wheel') a.x = site.i % 2 ? -1 : 1;
  const bellX = v.x + (grip && v.kind === 'pin' ? (v.x > 0 ? -6 : 6) : 0),
    bellY = v.y - (grip && v.kind === 'root' ? 6 : 0);
  b.x = aim(bellX - s.bell, 0.18);
  b.z = aim(Math.min(48, bellY) - s.depth, 0.18);
  b.action = true;
}
export function fieldPilot(f, c) {
  const a = idle(),
    b = idle();
  if (c === 'bridge') flyPilot(f.moth, a, b);
  if (c === 'cart') railPilot(f.rail, a, b);
  if (c === 'shutter' && !f.music.active) divePilot(f.dive, a, b);
  if (c === 'shutter' && f.music.active) {
    const m = f.music,
      i = Math.round((m.time + 1 / 30) / eighth);
    [a, b].forEach((c, side) => {
      const key = barScore(m.bar)[side][i];
      if (!key || key === '.') return;
      c.x = key === 'L' ? -1 : key === 'R' ? 1 : 0;
      c.action = !m.held[side] && !(m.hit[side] & (1 << i)) && Math.abs(m.time + 1 / 30 - i * eighth) < 0.1;
    });
  }
  return [a, b];
}
