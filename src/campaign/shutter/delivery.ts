import { terraceGardener, walkTerrace } from './footholds.ts';
import { box } from '../../core/solid.ts';
import { gardenerContact } from '../../core/collision.ts';
import type { Control, Player } from '../../core/player.ts';
export const landing = {
  bench: { x: -3.75, z: 0.25 },
  sill: { x: 2.45, z: -0.85 },
  cord: { x: 3.95, z: -0.91 },
};
export const landingSolids = [
  box(0, -2.28, 15, 0.5, 4.6, -2),
  box(2.72, -1.73, 3.4, 0.48, 0.81, -0.1),
  box(-3.75, -0.33, 1.3, 0.58, 0.47),
  box(0, 2.52, 14, 0.11, 1.15),
];
export function newDelivery() {
  return {
    seed: terraceGardener(-4.85, 0.71),
    fan: terraceGardener(-3.9, 1.24),
    phase: 'pickup' as 'pickup' | 'carry' | 'label' | 'received',
    sash: 0,
    turn: 0,
    held: [true, true],
  };
}
export type Delivery = ReturnType<typeof newDelivery>;
const beside = (p: Player, mark: { x: number; z: number }) =>
  Math.abs(p.y) < 0.23 && Math.hypot(p.x - mark.x, p.z - mark.z) < 0.93;
export function deliver(s: Delivery, a: Control, b: Control, dt: number) {
  if (s.phase === 'received') return;
  const seed = { ...s.seed },
    fan = { ...s.fan };
  const atCord = beside(s.fan, landing.cord) && s.phase !== 'label' && b.action;
  const atLabel = beside(s.fan, landing.sill) && s.phase === 'label' && b.action;
  const steady = s.phase === 'label' && beside(s.seed, landing.sill) && a.action;
  walkTerrace(landingSolids, s.seed, s.phase === 'carry' ? { ...a, boost: 0.7, jump: false } : a, dt, steady);
  walkTerrace(landingSolids, s.fan, b, dt, atCord || atLabel);
  gardenerContact(landingSolids, s.seed, s.fan, seed, fan, atCord || atLabel);
  if (steady) s.seed.facing = Math.atan2(landing.sill.x - s.seed.x, -1.55 - s.seed.z);
  if (atCord || atLabel)
    s.fan.facing = Math.atan2((atCord ? 3.99 : landing.sill.x) - s.fan.x, -1.55 - s.fan.z);
  const tap = a.action && !s.held[0];
  s.held = [a.action, b.action];
  if (s.phase === 'pickup' && tap && beside(s.seed, landing.bench)) s.phase = 'carry';
  if (s.phase === 'pickup' || s.phase === 'carry') {
    s.sash = Math.min(1, Math.max(0, s.sash + dt * (atCord ? 0.85 : -0.62)));
    if (s.phase === 'carry' && tap && s.sash > 0.78 && beside(s.seed, landing.sill)) {
      s.phase = 'label';
      s.sash = 1;
    }
  } else if (steady && atLabel) {
    s.turn = Math.min(1, Math.max(0, s.turn + b.x * dt * 1.05));
    if (s.turn === 1) s.phase = 'received';
  }
}
export function deliveryHints(s: Delivery): [string, string, string] {
  switch (s.phase) {
    case 'pickup':
      return [
        'Return the runner beans to Mrs. Sen',
        'Find the planter on the low bench. Tap F / X to lift it.',
        'Find the sash cord beside the fourth-floor window.',
      ];
    case 'carry':
      return [
        'Carry the planter to the open window',
        s.sash > 0.78
          ? 'Take the planter to the sill and tap F / X to set it down.'
          : 'Carry the planter to the sill. Wait for Nell to raise the sash.',
        'Hold K / X by the brass cord to lift the window.',
      ];
    case 'label':
      return [
        'Turn the return address toward the kitchen',
        'Stay beside the pot and hold F / X to steady it.',
        'Come beside the pot. Hold K / X and steer right to turn the address outward.',
      ];
    case 'received':
      return [
        'The runner beans are home.',
        'The address is facing the kitchen.',
        'Mrs. Sen has received the planter.',
      ];
  }
}
