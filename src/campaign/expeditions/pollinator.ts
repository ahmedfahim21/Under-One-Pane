import type { Control } from '../../core/player.ts';

export const species = [
  { name: 'Sorrel', x: -24, z: -12, mask: 3 },
  { name: 'Lupin', x: 0, z: -24, mask: 6 },
  { name: 'Vetch', x: 25, z: -13, mask: 12 },
  { name: 'Iris', x: 26, z: 15, mask: 24 },
  { name: 'Clover', x: 0, z: 25, mask: 48 },
  { name: 'Mallow', x: -26, z: 14, mask: 32 },
];
// The seed library keeps all six loci. Crossing the same donor twice restores its loci.
export const specimens = [21, 42, 28, 51, 11, 38];
export const genotype = (value: number) =>
  Array.from({ length: 6 }, (_, i) => (value & (1 << i) ? '●' : '○')).join('');
export const pressPerch = { x: 0, z: 1.52 };
export const clawDrop = 0.24 * 1.85;
export const perchTop = (flower: number) => (flower < 0 ? 0.49 : [1.46, 1.68, 1.38, 1.45, 1.42, 1.3][flower]);
export function newPollinator() {
  return {
    x: 0,
    z: pressPerch.z,
    altitude: perchTop(-1) + clawDrop,
    landed: false,
    heading: 0,
    speed: 0,
    pollen: 0,
    page: 0,
    held: false,
    clock: 0,
    note: '',
    perched: -1,
    folded: false,
    sampledAt: -10,
  };
}
export type Pollinator = ReturnType<typeof newPollinator>;
export function flowerPosition(i: number, time: number) {
  const f = species[i];
  return { x: f.x + Math.sin(time * 0.54 + i) * 0.83, z: f.z + Math.cos(time * 0.39 + i) * 0.68 };
}
export function fly(s: Pollinator, a: Control, b: Control, dt: number) {
  const lastTime = s.clock;
  s.clock += dt;
  const folded = b.jump && !b.action;
  s.folded = folded;
  // A folded moth rides the flower as its stem sways. Taking off releases the perch.
  const inPress = Math.hypot(s.x - pressPerch.x, s.z - pressPerch.z) < 2.2;
  if (folded && s.speed <= 1.05 && (s.perched >= 0 || inPress)) {
    const old = s.perched < 0 ? pressPerch : flowerPosition(s.perched, lastTime);
    const now = s.perched < 0 ? pressPerch : flowerPosition(s.perched, s.clock);
    if (Math.hypot(s.x - old.x, s.z - old.z) < 2.2) {
      const settle = 1 - Math.exp(-3.6 * dt);
      s.x += now.x - old.x + (old.x - s.x) * settle;
      s.z += now.z - old.z + (old.z - s.z) * settle;
    }
  }
  if (Math.hypot(a.x, a.z) > 0.18) {
    const diff = Math.atan2(a.x, a.z) - s.heading;
    s.heading += Math.max(-1.95 * dt, Math.min(1.95 * dt, Math.atan2(Math.sin(diff), Math.cos(diff))));
  }
  const cruise = b.action ? 5.7 : 0;
  s.speed += (cruise - s.speed) * Math.min(1, dt * (b.jump ? 5 : b.action ? 1.55 : 0.95));
  s.x = Math.max(-31, Math.min(31, s.x + (Math.sin(s.heading) + 0.09 * Math.cos(s.z * 0.13)) * s.speed * dt));
  s.z = Math.max(-30, Math.min(30, s.z + (Math.cos(s.heading) + 0.07 * Math.sin(s.x * 0.18)) * s.speed * dt));
  s.perched = species.findIndex((_, i) => {
    const p = flowerPosition(i, s.clock);
    return Math.hypot(s.x - p.x, s.z - p.z) < 2.1;
  });
  const perch = s.perched < 0 ? pressPerch : flowerPosition(s.perched, s.clock);
  const distance = Math.hypot(s.x - perch.x, s.z - perch.z);
  const landing = folded && s.speed <= 1.05 && distance < 2.2;
  const ground = perchTop(s.perched) + clawDrop;
  // On approach, lose height as the claws come over the perch. Limit climb and descent separately.
  const cruiseHeight = 2.85 + (0.62 * s.speed) / 5.7 + 0.052 * Math.sin(s.clock * 3);
  const target = landing ? ground + Math.max(0, distance - 0.16) * 0.43 : cruiseHeight;
  s.altitude += Math.max(-2.2 * dt, Math.min(2.7 * dt, target - s.altitude));
  s.landed = landing && distance <= 0.16 && Math.abs(s.altitude - ground) < 0.012;
  const edge = a.action && !s.held;
  s.held = a.action;
  if (!edge) return false;
  if (s.speed > 1.05) {
    s.note = 'Too fast to take pollen. Fold the wings on approach.';
    return false;
  }
  if (!folded) {
    s.note = 'Hold the wings folded while Ivo takes the impression.';
    return false;
  }
  if (!s.landed) {
    s.note = landing
      ? 'Keep the wings folded until the claws settle.'
      : 'Land beside a flower or the central press.';
    return false;
  }
  if (s.perched < 0) {
    if (s.pollen !== specimens[s.page]) {
      s.note = 'The sample pattern differs from the field card.';
      return false;
    }
    s.page++;
    s.pollen = 0;
    s.note = 'Pressed in the album.';
    return true;
  }
  if (s.perched >= 0) {
    s.sampledAt = s.clock;
    s.pollen ^= species[s.perched].mask;
    s.note = species[s.perched].name + ' crossed.';
    return true;
  }
  s.note = 'Land beside a flower or the central press.';
  return false;
}
