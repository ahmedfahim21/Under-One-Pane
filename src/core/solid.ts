import profiles from './prop-profiles.json' with { type: 'json' };
export type Face = { x: number; z: number; limit: number };
export type Solid = { bottom: number; top: number; faces: Face[]; step?: number };
export function box(x: number, z: number, w: number, d: number, top: number, bottom = 0): Solid {
  return {
    top,
    bottom,
    faces: [
      { x: 1, z: 0, limit: x + w / 2 },
      { x: -1, z: 0, limit: -x + w / 2 },
      { x: 0, z: 1, limit: z + d / 2 },
      { x: 0, z: -1, limit: -z + d / 2 },
    ],
  };
}
export const footprints = {
  'root-planter': 0.93,
  'bridge-latch': 0.52,
  'roof-vent': 1.12,
  'maintenance-cart': 1.32,
  cart: 1.42,
  'cart-switch': 0.42,
  'vine-bumper': 0.73,
  'station-door': 0.78,
  'track-sign': 0.64,
  'wind-spinner': 0.88,
  'shutter-slats': 1.12,
  'vine-step': 0.99,
  'shutter-crank': 0.66,
  'curved-pipe-assembly': 1.75,
} satisfies Record<keyof typeof profiles, number>;
export function prop(
  id: keyof typeof profiles,
  x: number,
  y: number,
  z: number,
  yaw = 0,
  growth = 1,
): Solid[] {
  const { height, slices } = profiles[id],
    scale = footprints[id] * growth,
    h = (height * scale) / slices.length;
  return slices.map((slice, j) => ({
    bottom: y + j * h,
    top: y + (j + 1) * h,
    faces: slice.map((limit, i) => {
      const angle = (i * 2 * Math.PI) / slice.length - yaw,
        nx = Math.cos(angle),
        nz = Math.sin(angle);
      return { x: nx, z: nz, limit: limit * scale + nx * x + nz * z };
    }),
  }));
}
