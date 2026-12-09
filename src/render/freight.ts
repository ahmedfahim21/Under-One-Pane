import { seedMail } from './seed-mail.ts';
import * as T from 'three';
import { brakeTravel, seatAge } from './mechanical-motion.ts';
import { runningBoard, switches, type CartRun } from '../campaign/freight/railway.ts';
import { ball, beamIn, box, material, paint, palette, ringIn } from './scenery.ts';
export function makeCartWorld(
  wagon: T.Group,
  lever: T.Group,
  bumper: T.Group,
  door: T.Group,
  sign: T.Group,
  spinner: T.Group,
) {
  const group = new T.Group();
  const trackSteel = material(0x466168, 0.39);
  const wetFloor = material(0x31575a, 0.6);
  const glow = material(0xeeb879);
  glow.emissive.setHex(0xc58436);
  glow.emissiveIntensity = 0.55;
  const line = new T.MeshBasicMaterial({ color: 0xd3a977 });
  const trackFloor = box(group, 15.8, 0.35, 5.82, 0.51, -0.21, 0, wetFloor);
  trackFloor.receiveShadow = true;
  for (let i = 0; i < 26; i++) {
    const x = -6.88 + i * 0.6;
    box(group, 0.49, 0.05, 1.53, x, -0.024, -1.73, paint.decking[i % 4]);
    box(group, 0.13, 0.07, 2.47, x, -0.014, 0, paint.cream);
  }
  for (const z of [-1.16, 1.16]) {
    box(group, 15.5, 0.15, 0.1, 0.51, 0.035, z, trackSteel);
    box(group, 15.48, 0.022, 0.035, 0.51, 0.122, z, paint.cream);
  }
  for (let i = 0; i < 10; i++) {
    const x = -6.63 + i * 1.64;
    box(group, 0.12, 0.48, 0.12, x, 0.24, -2.72, paint.steel);
    if (i) box(group, 1.55, 0.06, 0.07, x - 0.82, 0.44, -2.72, paint.steel);
  }
  box(group, 1.18, 0.19, 1.9, 7.66, -0.075, -0.22, paint.steel);
  box(group, 1.9, 2.17, 0.46, 7.68, 1.07, -2.04, paint.steel);
  door.position.set(7.68, 0, -1.74);
  group.add(door);
  box(group, 0.21, 0.22, 0.16, 8.21, 1.84, -1.78, glow);
  sign.position.set(-5.28, 0.75, -2.47);
  sign.rotation.y = 0.16;
  spinner.position.set(6.39, 0, -2.41);
  group.add(sign, spinner);
  ringIn(group, -6.24, 0.87, palette.fan, 0.68);
  ringIn(group, 4.71, 1.49, palette.seed, 0.5);
  const posts = switches.map((spot, i) => {
    const planted = bumper.clone(true);
    planted.position.set(spot.x, 0, spot.z);
    group.add(planted);
    const scale = planted.scale.x;
    const leverCopy = lever.clone(true);
    leverCopy.rotation.y = -0.35;
    leverCopy.position.set(spot.crossing, 0, -1.3);
    group.add(leverCopy);
    ringIn(group, spot.x, spot.z, palette.seed, 0.61);
    const points = new T.Group();
    points.position.set(spot.crossing - 0.42, 0.07, -1.14);
    group.add(points);
    box(points, 0.74, 0.066, 0.055, 0.35, 0, 0, trackSteel);
    const pullRod = box(group, 0.043, 0.07, 0.32, spot.crossing, 0.085, -1.23, paint.cream);
    const marker = box(group, 0.22, 0.025, 0.73, spot.crossing, 0.031, spot.lane, line);
    const bulb = ball(group, 0.125, spot.crossing, 0.53, -1.39, material(0xcc7850));
    bulb.material.emissive.setHex(0x6f362a);
    bulb.material.emissiveIntensity = 0.8;
    marker.rotation.y = i % 2 ? -0.17 : 0.17;
    return { planted, scale, bulb, marker, points, pullRod, seated: seatAge() };
  });
  const carriage = new T.Group();
  wagon.rotation.y = -0.1;
  carriage.add(wagon);
  box(
    carriage,
    1.55,
    0.1,
    runningBoard.depth,
    0,
    runningBoard.top - 0.018 - 0.05,
    runningBoard.z,
    paint.decking[2],
  );
  box(carriage, 1.58, 0.065, 0.048, 0, 0.32, runningBoard.z + runningBoard.depth / 2, paint.cream);
  for (const x of [-0.68, 0.68]) box(carriage, 0.09, 0.28, 0.68, x, 0.22, 0.6, trackSteel);
  const brake = new T.Group();
  brake.position.set(0.56, runningBoard.top - 0.025, 0.53);
  carriage.add(brake);
  box(brake, 0.068, 0.44, 0.075, 0, 0.21, 0, trackSteel);
  box(brake, 0.09, 0.082, 0.15, 0, 0.44, 0, paint.cream);
  const shoes = [-0.56, 0.59].map(x =>
    box(carriage, 0.13, 0.15, 0.11, x, 0.15, 0.385, trackSteel),
  );
  const brakeLoad = brakeTravel();
  const runningGear = (s: CartRun, dt: number) => {
    const load = brakeLoad(s.speed, dt, s.pause > 0 || s.won);
    brake.rotation.z = -0.18 - 0.52 * load;
    for (const shoe of shoes) shoe.position.z = 0.385 - 0.063 * load;
    posts.forEach(({ points, pullRod, seated }, i) => {
      const closed = i < s.next;
      const age = seated(closed, dt);
      const travel = closed ? T.MathUtils.smoothstep(age, 0, 0.16) : 0;
      const overshoot = age < 0.45 ? 0.035 * Math.sin(age * 32) * Math.exp(-age * 7) : 0;
      points.rotation.y = (i % 2 ? 1 : -1) * (0.1 + 0.25 * travel + overshoot);
      pullRod.position.z = -1.23 - travel * 0.11;
    });
  };
  const packets = seedMail();
  packets.tray.position.set(-0.16, 0.78, 0.15);
  carriage.add(packets.tray);
  beamIn(group, 5.6, -1.96, glow);
  beamIn(group, 7.0, -1.96, glow);
  group.add(carriage);
  return { group, carriage, posts, runningGear, mail: packets.pile };
}
