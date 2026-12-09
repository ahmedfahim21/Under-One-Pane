import type { Control } from '../../core/player.ts';

const limit = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));
export const shelfX = 2.24;
export const cageHalfWidth = 0.81,
  shelfHalfWidth = 0.775;
export const liftBeamHeight = 7.12,
  liftJumpTime = 0.65,
  liftGravity = 13.8;
export const sidings = ['Quay', 'Market', 'Glasshouse'];
export const waybills = [2, 0, 1, 2];
export const berthMarks = [7.4, 5.9, 6.8];
export const landings = [
  { y: 2.5, side: -1 },
  { y: 4.35, side: 1 },
  { y: 1.2, side: 1 },
  { y: 3.35, side: -1 },
];
export const forgings = [
  { name: 'Fishplate', sites: [-0.8, 0.8, 0], heat: 0.56 },
  { name: 'Clevis', sites: [0.4, -0.8, -0.4, 0.8], heat: 0.76 },
  { name: 'Draw eye', sites: [0, -0.8, 0.8, -0.4, 0.4], heat: 0.65 },
];

export function sidingZ(distance: number, lane: number) {
  const t = limit((distance - 2) / 2, 0, 1);
  return (lane - 1) * 1.4 * t * t * (3 - 2 * t);
}
export function carOnSiding(distance: number, lane: number) {
  const slope = (sidingZ(distance + 0.01, lane) - sidingZ(distance - 0.01, lane)) / 0.02;
  const axle = 0.41 / Math.hypot(1, slope);
  const front = sidingZ(distance + axle, lane),
    back = sidingZ(distance - axle, lane);
  return { x: distance - 4, z: (front + back) / 2, yaw: -Math.atan2(front - back, 2 * axle) };
}
export function newFreightMachines() {
  return {
    points: {
      done: 0,
      lever: 0,
      locked: -1,
      branch: -1,
      distance: 0,
      speed: 0,
      held: false,
      hand: false,
      faults: 0,
      reset: 0,
    },
    gears: {
      done: 0,
      height: 0,
      shore: 0,
      from: 0,
      to: 0,
      riderY: 0,
      riderV: 0,
      startY: 0,
      endY: 0,
      flight: 0,
      rescue: 0,
      rescueX: 0,
      rescueY: 0,
      pulled: false,
      jumpHeld: false,
      hand: false,
      faults: 0,
    },
    coupler: { done: 0, rivet: 0, heat: 0.2, head: 0, held: false, forging: false, blow: 0, faults: 0 },
  };
}
type Freight = ReturnType<typeof newFreightMachines>;

// The points can be moved until the leading axle passes the frog. Only Nell has the brake.
export function shunt(s: Freight['points'], a: Control, b: Control, dt: number) {
  if (s.done >= waybills.length) return;
  if (s.reset > 0) {
    const old = s.reset;
    s.reset = Math.max(0, s.reset - dt);
    s.distance = Math.max(0, s.distance - 3.5 * Math.min(dt, old));
    if (!s.reset) Object.assign(s, { distance: 0, locked: -1, branch: -1 });
    return;
  }
  if (s.branch < 0) {
    s.lever = limit(s.lever + a.x * dt * 1.55, -1, 1);
    if (a.action && !s.held && Math.abs(s.lever - Math.round(s.lever)) < 0.22)
      s.locked = Math.round(s.lever) + 1;
    if (s.locked >= 0 && Math.abs(s.lever - (s.locked - 1)) > 0.24) s.locked = -1;
  }
  s.held = a.action;
  s.hand = b.action;
  s.speed = limit(s.speed + ((b.action ? -3.8 : 1.65 * b.x) - 0.11) * dt, 0, 1.95);
  s.distance += s.speed * dt;
  if (s.distance >= 2 && s.branch < 0) {
    if (s.locked < 0) {
      s.distance = 2;
      s.speed = 0;
      return;
    }
    s.branch = s.locked;
  }
  const target = berthMarks[waybills[s.done]];
  const landed =
    b.action && s.speed < 0.06 && Math.abs(s.distance - target) < 0.42 && s.branch === waybills[s.done];
  const missed =
    s.distance > (s.branch < 0 ? 8.2 : berthMarks[s.branch] + 0.52) ||
    (b.action &&
      s.speed < 0.06 &&
      s.branch >= 0 &&
      s.branch !== waybills[s.done] &&
      s.distance >= berthMarks[s.branch] - 0.42);
  if (landed || missed) {
    if (landed) s.done++;
    else s.faults++;
    if (s.done < waybills.length) Object.assign(s, { speed: 0, reset: s.distance / 3.5 });
  }
}

export function liftRider(s: Freight['gears']) {
  const port = landings[Math.min(s.done, landings.length - 1)];
  if (s.rescue > 0) {
    const t = 1 - s.rescue / liftRescueTime(s),
      lift = Math.min(1, t / 0.35),
      reel = limit((t - 0.35) / 0.65, 0, 1);
    const crown = Math.max(s.rescueY, s.height) + 0.28;
    return {
      x: s.rescueX * shelfX * (1 - reel),
      y: s.rescueY + (crown - s.rescueY) * lift - (crown - s.height) * reel,
      airborne: true,
    };
  }
  if (s.flight > 0) {
    const u = 1 - s.flight / liftJumpTime;
    return { x: (s.from + (s.to - s.from) * u) * shelfX, y: s.riderY, airborne: true };
  }
  return { x: s.shore * shelfX, y: s.shore ? port.y : s.height, airborne: false };
}
export function liftRescueTime(s: Freight['gears']) {
  return 0.84 + Math.abs(s.rescueY - s.height) * 0.24;
}
function catchSling(s: Freight['gears'], x: number, y: number) {
  s.rescueX = x / shelfX;
  s.rescueY = y;
  s.rescue = liftRescueTime(s);
  s.flight = 0;
  s.shore = 0;
  s.pulled = false;
  s.faults++;
}
export function rideLift(s: Freight['gears'], a: Control, b: Control, dt: number) {
  const port = landings[s.done];
  if (!port) return;
  const jump = a.jump && !s.jumpHeld;
  s.jumpHeld = a.jump;
  s.hand = a.action;
  if (s.rescue > 0) {
    s.rescue = Math.max(0, s.rescue - dt);
    return;
  }
  const oldHeight = s.height;
  s.height = limit(s.height - (b.toolZ ?? b.z) * 1.35 * dt, 0, 4.8);
  if (s.flight > 0) {
    const previous = liftRider(s);
    const remaining = Math.max(0, s.flight - dt),
      u = 1 - remaining / liftJumpTime;
    const x = (s.from + (s.to - s.from) * u) * shelfX;
    const y = s.riderY + s.riderV * dt - 0.5 * liftGravity * dt * dt;
    s.riderV -= liftGravity * dt;
    const top = s.to ? port.y : s.height,
      prevTop = s.to ? port.y : oldHeight;
    const edge = s.to ? shelfX - shelfHalfWidth - 0.2 : cageHalfWidth + 0.2;
    const inside = s.to ? Math.abs(x) >= edge : Math.abs(x) <= edge;
    if (
      inside &&
      ((s.to !== 0 && s.to !== port.side) || Math.abs(top - s.startY) > 0.45 || previous.y < prevTop - 0.01)
    ) {
      const lip = (s.to || s.from) * edge;
      catchSling(
        s,
        Math.abs(x - previous.x) > 0.0001 && (previous.x - lip) * (x - lip) <= 0 ? lip : previous.x,
        previous.y,
      );
      return;
    }
    if (inside && s.riderV <= 0 && y <= top) {
      s.riderY = top;
      s.riderV = 0;
      if (!remaining) {
        s.flight = 0;
        s.shore = s.to;
        if (!s.shore && s.pulled) {
          s.pulled = false;
          s.done++;
        }
        return;
      }
    } else s.riderY = y;
    // Finish the descent if the returning cage moved lower after takeoff.
    s.flight = Math.max(1e-8, remaining);
    return;
  }
  if (s.shore && a.action) s.pulled = true;
  if (!jump || Math.abs(a.x) < 0.36) return;
  const to = s.shore + Math.sign(a.x);
  if (Math.abs(to) > 1) return;
  const startY = s.shore ? port.y : s.height,
    endY = limit(to ? port.y : s.height, startY - 0.45, startY + 0.45);
  Object.assign(s, {
    from: s.shore,
    to,
    startY,
    endY,
    riderY: startY,
    riderV: (endY - startY) / liftJumpTime + (liftGravity * liftJumpTime) / 2,
    flight: liftJumpTime,
  });
}

export function forge(s: Freight['coupler'], a: Control, b: Control, dt: number) {
  const bar = forgings[s.done];
  if (!bar) return;
  s.forging = a.action;
  s.heat = limit(s.heat + (a.action ? 0.29 : -0.18) * dt, 0.1, 1);
  s.head = limit(s.head + b.x * 1.2 * dt, -1, 1);
  s.blow = Math.max(0, s.blow - dt);
  if (b.action && !s.held && s.blow === 0) {
    s.blow = 0.36;
    if (Math.abs(s.heat - bar.heat) <= 0.11 && Math.abs(s.head - bar.sites[s.rivet]) < 0.145) {
      s.heat = Math.max(0.1, s.heat - 0.14);
      if (++s.rivet === bar.sites.length) {
        s.done++;
        s.rivet = 0;
      }
    } else s.faults++;
  }
  s.held = b.action;
}
