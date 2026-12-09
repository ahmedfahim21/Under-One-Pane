import type { Control } from '../../core/player.ts';

import { crossings, laneBounds } from './ferry-geometry.ts';
export { crossings } from './ferry-geometry.ts';

export const passengers = [
  { name: 'Finch', x: -3.15, weight: 0.28 },
  { name: 'Moth', x: -1.48, weight: -0.18 },
  { name: 'Beans', x: 2.85, weight: 0.48 },
];
export const gangwayTime = 1.65;
export const hingeTime = 0.33;
export const bankNames = ['Orchard', 'Dry garden'];
export function newFerry() {
  return {
    done: 0,
    faults: 0,
    legs: 0,
    bank: 0,
    banks: [0, 0, 0],
    held: -1,
    phase: 'dock' as 'dock' | 'sail' | 'unload',
    porter: 0,
    trim: 0,
    lane: 0,
    yaw: 0,
    sideSpeed: 0,
    contact: false,
    travel: 0,
    speed: 0,
    heel: 0,
    gate: 0,
    rudder: 0,
    pressed: false,
    gangway: 0,
    quayX: 0,
    berthOffset: 0,
    blowing: false,
    recoil: 0,
    fault: '',
  };
}
export type Ferry = ReturnType<typeof newFerry>;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export function unsafeCompany(s: Ferry) {
  const stays = s.banks.map((bank, i) => bank === s.bank && i !== s.held);
  if (stays[0] && stays[1]) return 'The finch would be left with the moth.';
  if (stays[1] && stays[2]) return 'The moth would be left with the beans.';
  return '';
}
export function nextBuoy(s: Ferry) {
  if (s.gate === crossings.length) return { travel: 1, x: 0 };
  const g = crossings[s.bank ? crossings.length - 1 - s.gate : s.gate];
  return { travel: s.bank ? 1 - g.at : g.at, x: g.x };
}
export function ballast(s: Ferry) {
  const gust = s.gate === 1 ? -0.55 : 0.6;
  return clamp((s.bank ? -gust : gust) + (s.held >= 0 ? passengers[s.held].weight : 0), -0.94, 0.94);
}
function land(s: Ferry) {
  s.done = Math.max(s.done, s.banks.filter((bank) => bank === 1).length);
  s.legs++;
  s.phase = 'dock';
  s.fault = '';
}
export function sailFerry(s: Ferry, a: Control, b: Control, dt: number) {
  if (s.done === passengers.length) return;
  s.rudder = s.phase === 'sail' ? s.rudder + clamp(b.x - s.rudder, -6 * dt, 6 * dt) : 0;
  const use = a.action && !s.pressed;
  s.pressed = a.action;
  if (s.gangway > 0) {
    s.gangway = Math.max(0, s.gangway - dt);
    s.blowing = false;
    return;
  }
  s.blowing = s.phase === 'sail' && b.action;
  if (s.phase !== 'sail') {
    s.porter = clamp(s.porter + a.x * (s.held < 0 ? 2.8 : 2.28) * dt, -3.65, 3.4);
    if (!use) return;
    const docked = Math.abs(s.porter) < 0.48;
    if (s.held >= 0 && Math.abs(s.porter - passengers[s.held].x) < 0.55) {
      s.banks[s.held] = s.bank;
      s.held = -1;
      if (s.phase === 'unload') land(s);
      return;
    }
    if (s.phase === 'unload') return;
    if (docked) {
      const unsafe = unsafeCompany(s);
      if (unsafe) {
        s.fault = unsafe + ' Bring the passenger back or choose another crossing.';
        s.faults++;
        return;
      }
      Object.assign(s, {
        phase: 'sail',
        gangway: gangwayTime,
        quayX: s.porter,
        berthOffset: 0,
        speed: 0,
        yaw: 0,
        sideSpeed: 0,
        contact: false,
        lane: 0,
        travel: 0,
        trim: 0,
        heel: 0,
        gate: 0,
        recoil: 0,
        fault: '',
        porter: 0,
      });
    } else if (s.held < 0) {
      s.held = passengers.findIndex((p, i) => Math.abs(s.porter - p.x) < 0.53 && s.banks[i] === s.bank);
    }
    return;
  }
  s.trim = clamp(s.trim + a.x * 1.9 * dt, -1, 1);
  s.heel += (ballast(s) - s.trim - s.heel) * Math.min(1, dt * 4.2);
  const wind = Math.max(s.speed, b.action ? 0.73 : 0);
  const helm = s.rudder * wind;
  const alignQuay = clamp((1 - s.travel) * 8, 0, 1);
  const desiredYaw = (s.bank ? 1 : -1) * helm * 0.43 * alignQuay;
  const proposedYaw = s.yaw + clamp(desiredYaw - s.yaw, -dt * 0.98, dt * 0.98);
  // The tiller can press a boat against a fender but cannot pivot the hull through it.
  const [yawLeft, yawRight] = laneBounds(s.bank, s.travel, proposedYaw);
  if (s.lane >= yawLeft && s.lane <= yawRight) s.yaw = proposedYaw;
  s.sideSpeed += clamp(helm * 2.85 + 0.17 * s.heel * s.speed - s.sideSpeed, -8 * dt, 8 * dt);
  const [left, right] = laneBounds(s.bank, s.travel, s.yaw);
  s.lane = clamp(s.lane + s.sideSpeed * dt, left, right);
  if ((s.lane === left && s.sideSpeed < 0) || (s.lane === right && s.sideSpeed > 0)) s.sideSpeed = 0;
  s.recoil = Math.max(0, s.recoil - dt);
  s.speed = clamp(s.speed + (b.action ? 0.55 : -0.95) * dt, 0, 1);
  if (s.gate === crossings.length)
    s.speed = Math.min(s.speed, Math.max(0.12, Math.sqrt(2 * 0.74 * (1 - s.travel) * 7.1)));
  const buoy = nextBuoy(s),
    next = Math.min(buoy.travel, s.travel + (s.speed * dt) / 7.1);
  const fits = (travel: number) => {
    const [lo, hi] = laneBounds(s.bank, travel, s.yaw);
    return s.lane >= lo - 1e-8 && s.lane <= hi + 1e-8;
  };
  const caught = !fits(next),
    listing = next >= buoy.travel && Math.abs(s.heel) > 0.5;
  const offBerth = s.gate === crossings.length && next >= 1 && Math.abs(s.lane) > 0.29;
  if (caught || listing || offBerth) {
    if (caught) {
      let lo = s.travel,
        hi = next;
      for (let i = 0; i < 12; i++) {
        const middle = (lo + hi) / 2;
        if (fits(middle)) lo = middle;
        else hi = middle;
      }
      s.travel = lo;
    }
    s.speed = 0;
    if (!s.contact && !s.recoil) {
      s.recoil = 0.44;
      s.faults++;
      s.fault = offBerth
        ? 'Line the bow up with the brass landing cleat.'
        : listing
          ? 'The low gunwale caught. Ivo, shift your weight uphill.'
          : 'The bow touched the reed boom. Nell, steer along it to the lantern gap.';
    }
    s.contact = true;
    return;
  }
  if (next > s.travel + 0.0001 || !b.action) s.contact = false;
  s.travel = next;
  if (s.travel < buoy.travel) return;
  if (s.gate < crossings.length) {
    s.gate++;
    return;
  }
  s.yaw = 0;
  s.gangway = gangwayTime;
  s.berthOffset = s.lane;
  s.quayX = 0;
  s.bank = 1 - s.bank;
  s.travel = 0;
  s.porter = 0;
  s.lane = 0;
  s.heel = 0;
  s.speed = 0;
  s.blowing = false;
  if (s.held < 0) land(s);
  else s.phase = 'unload';
}
