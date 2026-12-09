// Distances are in the same world units as the render meshes. Coordinates on the punt are local.
export const ferrySpan = 12;
export const buoyGap = 1.67;
export const waterline = -0.12;
export const deckTop = 0.255,
  quayTop = 0.235;
export const hullStations = [
  [-1.51, 0.12],
  [-1.15, 0.71],
  [0, 0.95],
  [1.15, 0.71],
  [1.51, 0.12],
] as const;
export const crossings = [
  { at: 0.3, x: -1.2 },
  { at: 0.68, x: 1.12 },
];
export const bankZ = (bank: number) => (bank ? -1 : 1) * (ferrySpan / 2 + 2.58);
export const hullZ = (bank: number, travel: number) => (bank ? -1 : 1) * ferrySpan * (0.5 - travel);
export const buoyZ = (at: number) => ferrySpan * (0.5 - at);
export function hullWidthAt(z: number) {
  if (Math.abs(z) > 1.51) return 0;
  for (let i = 1; i < hullStations.length; i++) {
    const [a, w] = hullStations[i - 1],
      [b, v] = hullStations[i];
    if (z <= b) return w + ((v - w) * (z - a)) / (b - a);
  }
  return 0;
}
// Clip the waterline footprint to the thickness of each reed boom. This catches a
// swinging bow or stern even when the centre of the boat is well clear.
const outline = [...hullStations.map(([z, w]) => [w, z]), ...hullStations.map(([z, w]) => [-w, z]).reverse()];
export function laneBounds(bank: number, travel: number, yaw = 0): [number, number] {
  const center = hullZ(bank, travel),
    sine = Math.sin(yaw),
    cosine = Math.cos(yaw);
  const points = outline.map(([x, z]) => ({ x: x * cosine + z * sine, z: z * cosine - x * sine }));
  const railClearance = 0.1; // copper rub rail and its lateral travel as the punt heels
  const innerWall = 4.17 - railClearance;
  let left = -innerWall - Math.min(...points.map((p) => p.x)),
    right = innerWall - Math.max(...points.map((p) => p.x));
  for (const gate of crossings) {
    const relative = buoyZ(gate.at) - center;
    if (Math.abs(relative) > 1.9) continue;
    const low = relative - 0.07,
      high = relative + 0.07;
    let min = Infinity,
      max = -Infinity;
    for (let i = 0; i < points.length; i++) {
      const a = points[i],
        b = points[(i + 1) % points.length];
      if (a.z >= low && a.z <= high) {
        min = Math.min(min, a.x);
        max = Math.max(max, a.x);
      }
      if (a.z === b.z) continue;
      for (const plane of [low, high]) {
        const t = (plane - a.z) / (b.z - a.z);
        if (t < 0 || t > 1) continue;
        const x = a.x + (b.x - a.x) * t;
        min = Math.min(min, x);
        max = Math.max(max, x);
      }
    }
    if (max < min) continue;
    left = Math.max(left, gate.x - buoyGap + 0.08 + railClearance - min);
    right = Math.min(right, gate.x + buoyGap - 0.08 - railClearance - max);
  }
  return [left, right];
}
export function deckPose(localX: number, roll: number, bob: number, localZ = 0, yaw = 0) {
  const tiltedX = localX * Math.cos(roll) - deckTop * Math.sin(roll);
  return {
    x: tiltedX * Math.cos(yaw) + localZ * Math.sin(yaw),
    y: waterline + bob + localX * Math.sin(roll) + deckTop * Math.cos(roll),
    z: localZ * Math.cos(yaw) - tiltedX * Math.sin(yaw),
  };
}
