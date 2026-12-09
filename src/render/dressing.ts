import * as T from 'three';
import { bridgeWorld, registerRainLamps } from './bridge.ts';
import { type Reel } from './cinematics.ts';
import { hangDryingLine, plantBed } from './garden.ts';
import { ball, box, cylinder, material, paint, random, scene, sunlight } from './scenery.ts';
export function dressStage(
  rooms: T.Group[],
  props: Record<'branch' | 'pane' | 'hoop' | 'pipe' | 'lantern', T.Group>,
) {
  const glass = new T.MeshPhysicalMaterial({
    color: 0x719ea6,
    roughness: 0.24,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const blackIron = material(0x263c42, 0.48),
    flashing = material(0x82624b, 0.42);
  const glow = new T.MeshBasicMaterial({ color: 0xffcf83 });
  const halo = document.createElement('canvas');
  halo.width = halo.height = 64;
  const ctx = halo.getContext('2d');
  if (!ctx) throw new Error('Could not paint the lamp glow');
  const gradient = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,234,173,.72)');
  gradient.addColorStop(0.19, 'rgba(255,181,86,.25)');
  gradient.addColorStop(1, 'rgba(255,133,58,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const glowMap = new T.CanvasTexture(halo);
  glowMap.colorSpace = T.SRGBColorSpace;
  const haloMat = new T.SpriteMaterial({
    map: glowMap,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const cable = (room: T.Object3D, points: T.Vector3[], radius: number, mat: T.Material) => {
    const tube = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points), 22, radius, 6, false), mat);
    room.add(tube);
    return tube;
  };
  const install = (
    room: T.Group,
    model: T.Group,
    x: number,
    y: number,
    z: number,
    yaw: number,
    scale = 1,
  ) => {
    const part = model.clone(true);
    part.position.set(x, y, z);
    part.rotation.y = yaw;
    part.scale.multiplyScalar(scale);
    room.add(part);
    return part;
  };
  const laundry = [hangDryingLine(rooms[0], -3.42, 2.94, -4.35), hangDryingLine(rooms[1], 4.4, 3.06, -4.39)];
  const pendants: T.Group[] = [],
    flowers: T.Object3D[] = [];
  rooms.forEach((room, k) => {
    box(room, 20.5, 0.32, 1.72, 0.15, -0.28, -3.7, paint.plaster);
    const practical = new T.PointLight(0xffc28a, 9, 6, 2);
    practical.position.set(k === 2 ? 4.9 : -4.1, 2.7, -2.45);
    room.add(practical);
    for (let i = 0; i < 7; i++) {
      const x = -8.8 + i * 3;
      const height = 3.85 + 0.12 * Math.cos(i);
      box(room, 0.13, height, 0.14, x, height / 2, -3.6, blackIron);
      box(room, 0.36, 0.22, 0.35, x, 0.11, -3.6, flashing);
      if (i < 6) {
        cable(
          room,
          [
            new T.Vector3(x, height, -3.6),
            new T.Vector3(x + 1.5, height - 0.53, -3.54),
            new T.Vector3(x + 3, height, -3.6),
          ],
          0.028,
          blackIron,
        );
        const pivot = new T.Group();
        pivot.position.set(x + 1.5, height - 0.52, -3.54);
        room.add(pivot);
        install(pivot, props.lantern, 0, -0.58, 0, 0, 0.94);
        ball(pivot, 0.09, 0, -0.38, 0, glow);
        pendants.push(pivot);
        const gleam = new T.Sprite(haloMat);
        gleam.scale.setScalar(1.15);
        gleam.position.set(0, -0.33, 0.07);
        pivot.add(gleam);
      }
      if (k !== 0 || x > 2 || x < -3) {
        install(room, props.pane, x, 0, -4.24, 0, 1.25);
        if (k !== 1) box(room, 2.7, 2.46, 0.035, x, 1.46, -4.29, glass);
        if (i % 2 === 0) install(room, props.pipe, x, -0.3, -3.3, 0.35, 1);
      }
      if (k !== 1 || i % 3 === 0) {
        const bed = plantBed(190 + i * 7 + k, 2.3, i % 2 === 1);
        bed.position.set(x, 0.2, -3.44);
        flowers.push(bed);
        room.add(bed);
        box(room, 2.54, 0.29, 0.66, x, 0.01, -3.45, paint.decking[1]);
      }
    }
    for (const y of [-0.8, -1.1])
      cable(
        room,
        [-8, -4, 0, 4, 8].map((x) => new T.Vector3(x, y + 0.11 * Math.sin(x), -3.45)),
        0.085,
        flashing,
      );
  });
  // The three starting roofs share this rig. Use the actual bulb centres for the rain highlights.
  registerRainLamps(pendants.filter(p => p.parent === bridgeWorld).map(p => {
    const bulb = p.position.clone();
    bulb.y -= .38;
    return bulb;
  }));
  const wreck = new T.Group();
  bridgeWorld.add(wreck);
  const boards = Array.from({ length: 13 }, (_, i) => {
    const board = box(wreck, 0.36, 0.11, 1.08, (i - 6) * 0.4, -0.035, 0, paint.decking[i % 4]);
    return board;
  });
  // Roof silhouettes extend above the play space and give the storm a visible scale.
  const city = new T.Group();
  scene.add(city);
  const warmWindow = new T.MeshBasicMaterial({ color: 0xd1aa70 });
  for (const i of [0, 1, 2, 15, 16]) {
    const x = (i - 8) * 3.8,
      z = -17 - random(i + 201) * 12;
    const roof = -4 + random(i + 320) * 9;
    box(city, 3.4, 15, 3.2, x, roof - 7.5, z, paint.plaster);
    box(city, 3.66, 0.16, 3.4, x, roof, z, blackIron);
    if (i % 3 === 0) {
      cylinder(city, 0.95, 0.95, 1.5, x, roof + 1.1, z, flashing);
      cylinder(city, 0.05, 1.05, 0.53, x, roof + 2.09, z, blackIron);
    } else {
      box(city, 0.46, 1.45, 0.52, x + 0.64, roof + 0.7, z, blackIron);
      cylinder(city, 0.16, 0.18, 1.2, x - 0.44, roof + 0.6, z, flashing);
    }
    for (let w = 0; w < 9; w++)
      if (random(i * 17 + w) > 0.38)
        box(
          city,
          0.27,
          0.42,
          0.04,
          x - 0.95 + (w % 3) * 0.94,
          roof - 0.85 - Math.floor(w / 3) * 1.12,
          z + 1.62,
          warmWindow,
        );
  }
  const dawnColor = new T.Color(0xffdfaa),
    stormColor = new T.Color(0xb3c9dc);
  let light = 0;
  return (chapter: Reel, reel: Reel | null, t: number, clock: number, sheltered: boolean) => {
    wreck.visible = reel === 'bridge' && t < 7.5;
    if (wreck.visible)
      boards.forEach((b, i) => {
        const fall = Math.max(0, t - 3.44 - Math.abs(i - 5) * 0.07);
        b.position.y = -0.035 - 3.7 * fall * fall;
        b.position.z = fall * (0.22 + random(i) * 0.35);
        b.rotation.set(fall * (1 + random(i) * 2), fall * (random(i) - 0.5), fall * (i % 2 ? 1 : -1));
      });
    laundry.forEach((animate) => animate(clock, sheltered ? 0.28 : 1));
    pendants.forEach((p, i) => {
      p.rotation.z = Math.sin(clock * (sheltered ? 1.35 : 2.7) + i * 0.3) * (sheltered ? 0.015 : 0.1);
    });
    flowers.forEach((p, i) => {
      p.rotation.z = Math.sin(clock * 2.6 + i) * 0.025;
    });
    light = T.MathUtils.lerp(light, chapter === 'shutter' && sheltered ? 1 : 0, 0.018);
    scene.backgroundIntensity = 0.47 + 0.23 * light;
    sunlight.color.copy(stormColor).lerp(dawnColor, light);
    sunlight.intensity = 1.83 + light * 1.12;
  };
}
