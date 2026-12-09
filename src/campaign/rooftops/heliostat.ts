import type { Control } from '../../core/player.ts';

// Measured in each gardener’s lane, from the centre of a station.
export const mirrorStand = { x: -0.84, z: -1.02, width: 1.62, depth: 0.78, height: 1.76 };
export const graftBed = { x: 0, z: -1.12, width: 3.34, depth: 0.66, height: 0.4 };
export const grafts = [
  { name: 'Copper', beam: -0.68, bend: 0.64 },
  { name: 'Ivory', beam: 0.04, bend: -0.68 },
  { name: 'Verdigris', beam: 0.7, bend: 0.18 },
] as const;
export function newHeliostat() {
  return { grown: 0, openedAt: -1, aim: 0, wind: 0, light: 0, powered: false, blowing: false };
}
export type Heliostat = ReturnType<typeof newHeliostat>;
const stop = (v: number) => Math.max(-1, Math.min(1, v));
export function graftLeaf(s: Heliostat) {
  const g = grafts[s.grown];
  return g ? Math.max(-1.28, Math.min(1.28, g.beam + (s.wind - g.bend) * 0.8)) : 0;
}
export const mirrorTolerance = 0.13, leafTolerance = 0.12;
export function graftSight(s: Heliostat) {
  const target = grafts[s.grown];
  const aimError = target ? target.beam - s.aim : 0;
  const leafError = s.aim - graftLeaf(s);
  const onMark = !!target && Math.abs(aimError) < mirrorTolerance;
  const onBud = !!target && Math.abs(leafError) < leafTolerance;
  return { aimError, leafError, onMark, onBud, charging: s.powered && s.blowing && onMark && onBud };
}
export function tendGraft(s: Heliostat, a: Control, b: Control, dt: number) {
  const graft = grafts[s.grown];
  if (!graft) return false;
  s.powered = a.action;
  s.blowing = b.action;
  if (a.action) s.aim = stop(s.aim + a.x * dt * 0.85);
  if (b.action) s.wind = stop(s.wind + b.x * dt * 0.89);
  else s.wind *= Math.exp(-dt * 2.2);
  const lit = graftSight(s).charging;
  s.light = Math.max(0, Math.min(1, s.light + dt * (lit ? 0.84 : -0.38)));
  if (s.light < 1) return false;
  s.grown++;
  s.light = 0;
  s.powered = false;
  s.blowing = false;
  return true;
}
