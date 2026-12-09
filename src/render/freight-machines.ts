import * as T from 'three';
import type { MachineRoom } from '../campaign/rooftops/machine-room.ts';
import {
  berthMarks,
  landings,
  liftRider,
  liftBeamHeight,
  shelfX,
  cageHalfWidth,
  shelfHalfWidth,
  sidingZ,
  carOnSiding,
  forgings,
  sidings,
  waybills,
} from '../campaign/rooftops/freight-machines.ts';
import { brakeTravel, seatAge } from './mechanical-motion.ts';
import type { MachineSet, Shot } from './machine-set.ts';

export function cableExchange(set: MachineSet) {
  const { root, mats: m, box, group, drum, oval, prop, beam, tag, pose } = set;
  set.roof(11.2, 6.0);
  prop('derrick', -5, -5.1, -12, 1.03);
  for (let i = 0; i < 3; i++) {
    for (const edge of [-0.28, 0.28]) {
      if (!i) beam(root, m.iron, [-4, 0.14, edge], [-2, 0.14, edge], 0.07);
      for (let j = 0; j < 12; j++) {
        const a = 2 + j / 6,
          b = a + 1 / 6;
        beam(root, m.iron, [a - 4, 0.14, edge + sidingZ(a, i)], [b - 4, 0.14, edge + sidingZ(b, i)], 0.07);
      }
      beam(root, m.iron, [0, 0.14, edge + sidingZ(4, i)], [4.3, 0.14, edge + sidingZ(4, i)], 0.07);
    }
    const x = berthMarks[i] - 4,
      z = sidingZ(7, i);
    for (const e of [-0.39, 0.39]) box(root, m.paper, x + e, 0.145, z, 0.09, 0.074, 0.89);
    tag(sidings[i], 4.28, 0.8, z, 1.32);
  }
  for (let d = 0; d < 8.4; d += 0.44)
    for (let lane = 0; lane < (d < 2 ? 1 : 3); lane++)
      box(root, m.wood, d - 4, 0.055, sidingZ(d, lane), 0.15, 0.105, 0.96);
  const cart = group(root);
  box(cart, m.iron, 0, 0.27, 0, 1.14, 0.24, 0.83);
  box(cart, m.wood, 0, 0.41, 0, 1.21, 0.14, 0.88);
  for (const x of [-0.41, 0.41])
    for (const z of [-0.28, 0.28]) drum(cart, m.dark, x, 0.18, z, 0.2, 0.1).rotation.x = Math.PI / 2;
  box(cart, m.copper, 0.42, 0.66, 0, 0.08, 0.47, 0.72);
  const handbrake = group(cart);
  handbrake.position.set(-0.24, 0.4, 0.25);
  box(handbrake, m.wornSteel, 0, 0.26, 0, 0.055, 0.53, 0.062);
  box(handbrake, m.wood, 0, 0.515, 0, 0.12, 0.065, 0.14);
  const shoe = box(cart, m.wornSteel, 0.31, 0.19, 0.43, 0.17, 0.13, 0.075);
  const brake = brakeTravel();
  const switchSeat = seatAge();
  const handle = group(root);
  handle.position.set(-2.28, 0.45, 1.99);
  box(root, m.iron, -2.28, 0.22, 1.99, 0.65, 0.44, 0.52);
  box(handle, m.copper, 0, 0.34, 0, 0.065, 0.65, 0.075);
  oval(handle, m.amber, 0, 0.68, 0, 0.105, 0.105, 0.105);
  const blades = [-0.28, 0.28].map((z) => {
    const pivot = group(root);
    pivot.position.set(-2, 0.17, z);
    box(pivot, m.copper, 0.72, 0, 0, 1.45, 0.07, 0.07);
    return pivot;
  });
  const lamp = oval(root, m.blue, -1.58, 0.9, 1.95, 0.12, 0.14, 0.12);
  box(root, m.iron, -1.58, 0.44, 1.95, 0.07, 0.86, 0.07);
  // The switchman's signal faces the cab. Its arm follows the route even while the car is away.
  const semaphore = group(root);
  semaphore.position.set(-1.9, 1.48, -1.43);
  box(root, m.iron, -1.9, 0.72, -1.43, 0.085, 1.44, 0.085);
  box(semaphore, m.copper, 0.32, 0, 0, 0.73, 0.105, 0.067);
  box(semaphore, m.paper, 0.53, 0, 0.034, 0.11, 0.106, 0.023);
  const freight = waybills.map((lane, i) => {
    const x = berthMarks[lane] - 4 + (i % 2) * 0.48,
      z = sidingZ(7, lane) - 0.54;
    const crate = box(root, m.wood, x, 0.25, z, 0.52, 0.5, 0.44);
    box(crate, m.copper, 0, 0.05, 0, 0.13, 1.01, 1.02);
    return crate;
  });
  return (r: MachineRoom, t: number, dt: number): Shot[] => {
    const s = r.points,
      lane = s.branch < 0 ? 1 : s.branch,
      { x, z, yaw } = carOnSiding(s.distance, lane);
    cart.position.set(x, 0.195, z);
    cart.rotation.y = yaw;
    const load = brake(s.speed, dt, s.hand);
    handbrake.rotation.z = 0.14 + 0.58 * load;
    shoe.position.z = 0.43 - 0.085 * load;
    const age = switchSeat(s.locked >= 0, dt);
    const rebound = age < 0.45 ? 0.09 * Math.sin(age * 36) * Math.exp(-age * 8) : 0;
    semaphore.rotation.z = T.MathUtils.damp(
      semaphore.rotation.z, s.locked < 0 ? -0.88 : (s.locked - 1) * 0.42 + rebound, 13, dt,
    );
    handle.rotation.z = T.MathUtils.damp(handle.rotation.z, -s.lever * 0.71 + rebound, 18, dt);
    for (const blade of blades) blade.rotation.y = handle.rotation.z * 0.845;
    lamp.material = s.locked < 0 ? m.blue : m.amber;
    freight.forEach((o, i) => (o.visible = i < s.done));
    pose(0, -2.37, 0, 2.56, Math.PI, s.held, t, dt);
    pose(1, x, 0.675, z, Math.PI / 2 + cart.rotation.y, s.hand, t, dt, 0, false, 0);
    return [
      [-1.92, 0.5, 0.65, 6.2, 3.35, 0.25],
      [x + 0.59, 0.55, z, 5.0, 2.75, -0.58],
    ];
  };
}

export function windingHouse(set: MachineSet) {
  const { root, mats: m, box, group, drum, oval, beam, tag, pose } = set;
  set.roof(8.5, 4.6);
  set.prop('reelProp', 3.25, 0, -0.55, 0.8);
  for (const x of [-1.1, 1.1]) {
    box(root, m.iron, x, liftBeamHeight / 2, -0.65, 0.15, liftBeamHeight, 0.22);
    for (let j = 0; j < 5; j++) beam(root, m.copper, [x, 0.7 + j, -0.67], [-x, 1.7 + j, -0.67], 0.07);
  }
  set.block(box(root, m.iron, 0, liftBeamHeight, -0.25, 2.58, 0.23, 1.2));
  const cables = [-0.65, 0.65].map((x) => box(root, m.copper, x, 3, 0, 0.045, 4, 0.045));
  const cage = group(root);
  box(cage, m.wood, 0, -0.065, 0, cageHalfWidth * 2, 0.13, 1.28);
  for (const x of [-0.73, 0.73]) box(cage, m.iron, x, 0.52, -0.55, 0.075, 1.04, 0.075);
  box(cage, m.copper, 0, 0.92, -0.55, 1.54, 0.061, 0.075);
  const pins = landings.map((p, i) => {
    const rack = group(root),
      x = p.side * shelfX;
    // Keep open air above the ledge available to Ivo's camera as the rack extends.
    set.block(box(rack, m.iron, x, p.y - 0.09, 0, 2 * shelfHalfWidth, 0.18, 1.35), true);
    beam(
      rack,
      m.copper,
      [x + p.side * 0.52, p.y - 0.15, -0.4],
      [x + p.side * 0.55, p.y - 0.38, -0.81],
      0.115,
    );
    set.block(box(rack, m.dark, x, p.y + 0.24, -0.52, 0.52, 0.44, 0.12), true);
    // The number is on the front apron, clear of the pin handle from either seat.
    rack.attach(tag(String(i + 1), x, p.y - 0.17, 0.73, 0.52));
    box(rack, m.copper, x, p.y - 0.095, 0.67, 2 * shelfHalfWidth, 0.055, 0.035);
    for (const side of [-1, 1]) {
      const edge = x + side * shelfHalfWidth * 0.8;
      beam(rack, m.dark, [edge, p.y - 0.14, 0.59], [edge, p.y - 0.47, -0.44], 0.065);
      oval(rack, m.copper, edge, p.y - 0.09, 0.7, 0.039, 0.039, 0.019);
    }
    const pin = drum(rack, m.amber, x, p.y + 0.36, -0.34, 0.095, 0.61);
    drum(rack, m.copper, x, p.y + 0.12, -0.34, 0.15, 0.09);
    const handle = new T.Mesh(new T.TorusGeometry(0.105, 0.027, 8, 24), m.copper);
    handle.position.set(x, p.y + 0.74, -0.34);
    rack.add(handle);
    return { rack, pin, handle };
  });
  const sling = box(root, m.copper, 0, 0, 0, 0.027, 1, 0.027);
  const carry = drum(root, m.copper, 0, 0, 0, 0.095, 0.5);
  const crank = group(root);
  crank.position.set(2.78, 0.73, 0.95);
  const wheel = new T.Mesh(new T.TorusGeometry(0.41, 0.052, 10, 36), m.copper);
  crank.add(wheel);
  drum(crank, m.iron, 0, 0, 0, 0.115, 0.18).rotation.x = Math.PI / 2;
  for (let i = 0; i < 5; i++) {
    const angle = (i * Math.PI * 2) / 5;
    beam(crank, m.dark, [0, 0, 0], [Math.cos(angle) * 0.41, Math.sin(angle) * 0.41, 0], 0.054);
  }
  box(crank, m.copper, 0.21, 0, 0.09, 0.42, 0.07, 0.07);
  oval(crank, m.paper, 0.42, 0, 0.1, 0.08, 0.08, 0.08);
  return (r: MachineRoom, t: number, dt: number): Shot[] => {
    const s = r.gears,
      port = landings[Math.min(s.done, landings.length - 1)];
    const { x, y, airborne } = liftRider(s);
    sling.visible = s.rescue > 0;
    sling.scale.y = Math.max(0.02, liftBeamHeight - y - 0.68);
    sling.position.set(x, y + 0.68 + sling.scale.y / 2, 0.09);
    cage.position.y = s.height;
    cables.forEach((o) => {
      o.scale.y = Math.max(0.05, liftBeamHeight - s.height);
      o.position.y = s.height + o.scale.y / 2;
    });
    pins.forEach(({ pin, rack, handle }, i) => {
      rack.position.z = T.MathUtils.damp(rack.position.z, i === s.done ? 0 : -1.65, 12, dt);
      pin.visible = i > s.done || (i === s.done && !s.pulled);
      handle.visible = pin.visible;
      pin.material = i === s.done ? m.amber : m.iron;
    });
    carry.visible = s.pulled;
    carry.position.set(x + 0.26, y + 0.57, 0.12);
    crank.rotation.z = s.height * 3.4;
    pose(
      0,
      x,
      y,
      0.03,
      s.flight ? (Math.sign(s.to - s.from) * Math.PI) / 2 : (port.side * Math.PI) / 2,
      s.hand,
      t,
      dt,
      airborne ? s.riderV : 0,
      airborne,
      0,
    );
    pose(1, 2.81, 0, 1.5, Math.PI, true, t, dt);
    return [
      [x * 0.72, y + 0.72, 0.24, 6.25, 2.35, 0.18],
      [0.95, 2.48, 0, 9.6, 3.28, 0.42],
    ];
  };
}

export function couplingForge(set: MachineSet) {
  const { root, mats: m, box, group, drum, oval, pose } = set;
  set.roof(7.6, 4.6);
  set.prop('housing', -3.45, 0, -1.6, 0.64);
  set.prop('frame', 3.18, 0, -1.52, 0.7);
  set.block(box(root, m.brick, -1.83, 0.57, -0.56, 2.02, 1.14, 1.65));
  box(root, m.iron, -1.83, 1.59, -1.13, 2.22, 0.23, 1.4);
  box(root, m.brick, -1.83, 2.76, -1.4, 0.68, 2.28, 0.7);
  // The refractory cheeks, tuyère and soot-dark grate frame the hottest part of the hearth.
  const ember = new T.MeshStandardMaterial({
    color: 0x953d22,
    emissive: 0xff5f19,
    emissiveIntensity: 0.48,
    roughness: 0.86,
  });
  const fire = new T.PointLight(0xff833e, 1.7, 4.1);
  fire.position.set(-1.82, 1.39, -0.42);
  root.add(fire);
  box(root, m.dark, -1.83, 1.14, -0.54, 1.8, 0.09, 1.2);
  for (const side of [-1, 1]) box(root, m.brick, -1.83 + side * 0.91, 1.36, -0.61, 0.17, 0.48, 1.29);
  for (let i = 0; i < 6; i++) box(root, m.iron, -2.55 + i * 0.29, 1.19, -0.33, 0.07, 0.07, 0.9);
  const coals = Array.from({ length: 9 }, (_, i) =>
    oval(root, ember, -2.3 + (i % 3) * 0.43, 1.13, -0.69 + Math.floor(i / 3) * 0.26, 0.21, 0.11, 0.19),
  );
  const bellows = oval(root, m.copper, -2.65, 0.61, 0.56, 0.55, 0.27, 0.58);
  for (let i = 0; i < 3; i++) oval(root, m.wood, -2.65, 0.44 + i * 0.11, 0.56, 0.54 - i * 0.02, 0.055, 0.57);
  set.beam(root, m.copper, [-2.52, 0.59, 0.24], [-1.83, 1.18, -0.33], 0.12);
  box(root, m.dark, 0.74, 0.43, 0.09, 2.15, 0.86, 1.26);
  box(root, m.iron, 0.74, 0.94, 0.09, 2.66, 0.22, 1.46);
  const glowing = new T.MeshStandardMaterial({
    color: 0xad6847,
    emissive: 0xe67938,
    emissiveIntensity: 0.35,
    metalness: 0.45,
    roughness: 0.54,
  });
  box(root, glowing, 0.74, 1.11, 0.12, 2.46, 0.13, 0.47);
  const punch = group(root);
  box(punch, m.iron, 0, 0.3, 0, 0.13, 0.71, 0.14);
  box(punch, m.copper, 0, 0, 0, 0.27, 0.15, 0.28);
  box(root, m.iron, 0.74, 2.27, -0.27, 2.9, 0.14, 0.16);
  const bosses = Array.from({ length: 5 }, () => drum(root, m.copper, 0, 1.21, 0.12, 0.12, 0.085));
  const spark = Array.from({ length: 8 }, () => oval(root, m.amber, 0, 0, 0, 0.017, 0.035, 0.017));
  const bars = forgings.map((_, i) => box(root, m.copper, 2.55, 0.17 + i * 0.12, -0.48, 1.14, 0.11, 0.38));
  return (r: MachineRoom, t: number, dt: number): Shot[] => {
    const s = r.coupler,
      bar = forgings[Math.min(s.done, forgings.length - 1)],
      x = 0.74 + s.head * 1.2;
    ember.emissiveIntensity = 0.33 + s.heat * 0.74;
    fire.intensity = 1.35 + s.heat + Math.sin(t * 18) * 0.12;
    glowing.emissiveIntensity = s.heat * 0.95;
    bellows.scale.y = 0.21 + (s.forging ? Math.sin(t * 11) * 0.105 : 0.05);
    coals.forEach((o, i) => (o.scale.y = 0.07 + s.heat * 0.05 + Math.sin(t * 9 + i) * 0.03));
    bosses.forEach((o, i) => {
      o.visible = i < bar.sites.length;
      o.position.x = 0.74 + bar.sites[i] * 1.2;
      o.material = i < s.rivet || s.done === 3 ? m.dark : i === s.rivet ? m.amber : m.copper;
    });
    punch.position.set(x, 1.74 - Math.sin((s.blow / 0.36) * Math.PI) * 0.48, 0.12);
    const u = 1 - s.blow / 0.36;
    spark.forEach((o, i) => {
      o.visible = s.blow > 0;
      o.position.set(
        x + Math.cos(i * 2.4) * u * 0.6,
        1.21 + u * (1 - u) * 1.95,
        0.12 + u * Math.sin(i * 2.4) * 0.36,
      );
    });
    bars.forEach((v, i) => (v.visible = i < s.done));
    pose(0, -2.45, 0, 1.26, Math.PI, s.forging, t, dt);
    pose(1, x, 0, 1.06, Math.PI, s.held, t, dt);
    return [
      [-1.6, 0.82, 0.23, 5.1, 2.47, 0.22],
      [0.76, 0.82, 0.28, 4.82, 2.4, -0.16],
    ];
  };
}
