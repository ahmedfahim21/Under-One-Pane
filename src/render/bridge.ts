import * as T from 'three';
import { innerEdge, landmarks, stemCount, stemRadius } from '../campaign/bridge/crossing.ts';
import { bridgeLeafGeometry, plantBed } from './garden.ts';
import { ball, box, cylinder, material, paint, palette, random, scene } from './scenery.ts';
const rainGeometry = new T.BufferGeometry();
const rainData = new Float32Array(550 * 6);
const rainTint = new Float32Array(rainData.length);
const stormTint = new T.Color(0xb4d6d7), lanternTint = new T.Color(0xffce85);
const lampCenters: T.Vector3[] = [];
export function registerRainLamps(centers: T.Vector3[]) {
  lampCenters.splice(0, lampCenters.length, ...centers);
}
export function lampRainAmount(x: number, y: number, z: number, centers: readonly T.Vector3[]) {
  let amount = 0;
  for (const lamp of centers) {
    const dx = (x - lamp.x) / 1.65, dy = (y - lamp.y) / 1.8, dz = (z - lamp.z) / 1.25;
    const falloff = Math.max(0, 1 - dx * dx - dy * dy - dz * dz);
    amount = Math.max(amount, falloff * falloff);
  }
  return amount;
}
const rain = new T.LineSegments(
  rainGeometry,
  new T.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.34, depthWrite: false }),
);
rainGeometry.setAttribute('position', new T.BufferAttribute(rainData, 3).setUsage(T.DynamicDrawUsage));
rainGeometry.setAttribute('color', new T.BufferAttribute(rainTint, 3).setUsage(T.DynamicDrawUsage));
rain.frustumCulled = false;
scene.add(rain);
const rainDrops = Array.from({ length: rainData.length / 6 }, (_, i) => ({
  x: random(i + 750) * 29 - 14.5,
  phase: random(i + 1400) * 13,
  speed: 5.8 + random(i + 480) * 4.2,
  z: random(i + 2200) * 19 - 13,
}));
export function drawRain(time: number, sheltered: boolean) {
  rain.material.opacity += ((sheltered ? 0.08 : 0.33) - rain.material.opacity) * 0.055;
  for (let i = 0; i < rainData.length / 6; i++) {
    const drop = rainDrops[i];
    const y = ((((drop.phase - time * drop.speed) % 13) + 13) % 13) - 1;
    const x = drop.x + (12 - y) * (0.065 / 0.31);
    const z = drop.z - (12 - y) * (0.028 / 0.31);
    const start = i * 6;
    const glow = lampRainAmount(x, y, z, lampCenters);
    for (let offset = 0; offset <= 3; offset += 3) {
      const weight = offset === 0 ? glow : glow * .68;
      rainTint[start + offset] = T.MathUtils.lerp(stormTint.r, lanternTint.r, weight);
      rainTint[start + offset + 1] = T.MathUtils.lerp(stormTint.g, lanternTint.g, weight);
      rainTint[start + offset + 2] = T.MathUtils.lerp(stormTint.b, lanternTint.b, weight);
    }
    rainData[start] = x;
    rainData[start + 1] = y;
    rainData[start + 2] = z;
    rainData[start + 3] = x - 0.065;
    rainData[start + 4] = y + 0.31;
    rainData[start + 5] = z + 0.028;
  }
  rainGeometry.attributes.position.needsUpdate = true;
  rainGeometry.attributes.color.needsUpdate = true;
}

const skylight = new T.MeshStandardMaterial({ color: 0x3b3020, emissive: 0xe9a35a, emissiveIntensity: 0.55 });
export const bridgeWorld = new T.Group();
scene.add(bridgeWorld);

for (const sign of [-1, 1]) {
  const center = 4.9 * sign;
  // The two houses run down to the street, so a view past a roof edge finds wall and mist,
  // never the painted skyline behind it.
  box(bridgeWorld, 4.8, 24, 6.2, center, -12.2, 0, paint.plaster);
  // A lower neighbour on each outer side: slate roof, chimneys and one lit skylight.
  const outer = 10.15 * sign;
  box(bridgeWorld, 5.7, 24, 6.2, outer, -13.75, 0, paint.plaster);
  // Pitched slate roof, ridge running front to back, gable ends of the house below.
  for (const side of [-1, 1]) {
    const slope = box(bridgeWorld, 3.12, 0.14, 6.36, outer + side * 1.42, -1.4, 0, paint.slate);
    slope.rotation.z = -side * 0.36;
  }
  box(bridgeWorld, 0.2, 0.16, 6.4, outer, -0.88, 0, paint.edge);
  for (const [dx, dz] of [
    [-1.6, -2.1],
    [1.9, 1.2],
  ])
    box(bridgeWorld, 0.42, 1.05, 0.42, outer + dx * sign, -1.06, dz, paint.plaster);
  const light = box(bridgeWorld, 1.1, 0.06, 0.78, outer + 1.25 * sign, -1.3, 0.7, skylight);
  light.rotation.z = -sign * 0.36;
  box(bridgeWorld, 4.86, 0.25, 6.26, center, -0.21, 0, paint.edge);
  for (let i = 0; i < 15; i++) {
    const z = (i - 7) * 0.408;
    box(bridgeWorld, 4.79, 0.1, 0.39, center, -0.05, z, paint.decking[i % 4]);
  }
  box(bridgeWorld, 0.13, 0.1, 6.15, innerEdge * sign, -0.035, 0, paint.cream);
  for (let i = 0; i < 5; i++) {
    const x = (2.62 + i * 1.16) * sign;
    box(bridgeWorld, 0.11, 0.76, 0.11, x, 0.36, -3.02, paint.steel);
    box(bridgeWorld, 0.15, 0.09, 0.15, x, 0.77, -3.02, paint.cream);
    if (i > 0) box(bridgeWorld, 1.08, 0.075, 0.075, x - sign * 0.58, 0.58, -3.02, paint.steel);
  }
  for (let i = 0; i < 4; i++) {
    box(bridgeWorld, 0.52, 0.72, 0.05, center - 1.5 + i, -1.4, 3.11, paint.glass);
  }
}
const house = new T.Group();
house.position.set(6.12, 0, -1.45);
bridgeWorld.add(house);
box(house, 2.25, 2.35, 1.4, 0, 1.18, 0, paint.steel);
box(house, 1.91, 2.09, 0.04, 0, 1.19, 0.72, paint.glass);
box(house, 0.92, 1.67, 0.05, 0, 0.92, 0.75, paint.cream);
box(house, 0.72, 1.48, 0.06, 0, 0.9, 0.79, paint.glass);
ball(house, 0.048, 0.28, 0.92, 0.85, paint.cream);
for (const x of [-0.56, 0.56]) box(house, 0.06, 2.18, 0.045, x, 1.13, 0.76, paint.cream);
box(house, 2.09, 0.055, 0.05, 0, 1.79, 0.76, paint.cream);
for (const sign of [-1, 1]) {
  box(house, 2.4, 0.12, 0.92, 0, 2.47, sign * 0.37, paint.steel).rotation.x = sign * 0.42;
  box(house, 2.27, 0.035, 0.8, 0, 2.55, sign * 0.36, paint.glass).rotation.x = sign * 0.42;
}

export function planter(x: number, z: number) {
  cylinder(bridgeWorld, 0.33, 0.24, 0.27, x, 0.135, z, paint.clay);
  cylinder(bridgeWorld, 0.33, 0.31, 0.09, x, 0.27, z, paint.cream);
  cylinder(bridgeWorld, 0.26, 0.26, 0.03, x, 0.325, z, paint.soil);
  const fern = plantBed(124 + Math.round((x + 8) * 5), 0.52, true);
  fern.position.set(x, 0.33, z);
  fern.scale.setScalar(0.78);
  bridgeWorld.add(fern);
}
planter(-4.95, -2.45);
planter(5.9, 2.26);
planter(6.75, 2.32);

export function ring(x: number, z: number, color: number, size: number) {
  const mat = new T.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.75,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const mesh = new T.Mesh(new T.RingGeometry(size - 0.055, size, 40), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.018, z);
  bridgeWorld.add(mesh);
  return mesh;
}
export const seedRing = ring(landmarks.seed.x, landmarks.seed.z, palette.seed, 0.89);
export const fanRing = ring(landmarks.fan.x, landmarks.fan.z, palette.fan, 0.94);
export const latchRing = ring(landmarks.latch.x, landmarks.latch.z, 0xf0c987, 0.67);
export const exitRing = ring(landmarks.finish.x, landmarks.finish.z, 0xb6dfa0, 1.12);
export const latch = new T.Group();
latch.position.set(landmarks.latch.x - 0.31, 0, -0.38);
bridgeWorld.add(latch);
export const latchLight = ball(latch, 0.065, 0, 0.68, 0, material(0xf3ac65));
const rootMark = cylinder(bridgeWorld, 0.33, 0.38, 0.045, -2.64, 0.015, 0, paint.soil);
rootMark.scale.z = 1.12;

export const vine = new T.Group();
bridgeWorld.add(vine);
vine.visible = false;
export const stems = Array.from({ length: stemCount }, () =>
  cylinder(vine, 0.22, stemRadius, 1, 0, 0, 0, paint.leaves),
);
const blade = bridgeLeafGeometry();
const bladeMats = [0xa2b969, 0x778f58].map(color => new T.MeshStandardMaterial({
  color, vertexColors: true, side: T.DoubleSide, roughness: .72,
}));
export const leaves = Array.from({ length: 16 }, (_, i) => {
  const leaf = new T.Mesh(blade, bladeMats[i % 2]);
  vine.add(leaf);
  return leaf;
});
const vineSkin = material(0x3f5e34, 0.73);
export const twist = new T.InstancedMesh(new T.CylinderGeometry(0.058, 0.063, 1, 7), vineSkin, 3 * 36);
twist.frustumCulled = false;
vine.add(twist);
export const up = new T.Vector3(0, 1, 0);
export const asVector = ({ x, y, z }: { x: number; y: number; z: number }) => new T.Vector3(x, y, z);
export const gusts = Array.from({ length: 19 }, (_, i) => {
  const puff = ball(
    bridgeWorld,
    0.05,
    0,
    0,
    0,
    new T.MeshBasicMaterial({ color: i % 2 ? 0xb6eae1 : 0xe2f4cb, transparent: true, opacity: 0.62 }),
  );
  puff.visible = false;
  puff.scale.set(2.6, 0.7, 0.78);
  return puff;
});
