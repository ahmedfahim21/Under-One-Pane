import * as T from 'three';
import { ferryWater } from './ferry-water.ts';
import type { Surfaces } from './surfaces.ts';
import {
  bankNames,
  crossings,
  passengers,
  gangwayTime,
  hingeTime,
} from '../campaign/rooftops/pollinator-ferry.ts';
import type { MachineRoom } from '../campaign/rooftops/machine-room.ts';
import { silkWings } from './silk-moth.ts';
import type { MachineSet, Shot } from './machine-set.ts';

import {
  waterline,
  bankZ,
  hullZ,
  hullStations,
  buoyZ,
  buoyGap,
  deckPose,
  quayTop,
} from '../campaign/rooftops/ferry-geometry.ts';
export function pollinatorFerryView(set: MachineSet, surfaces: Surfaces) {
  const { root, mats: m, box, group, drum, oval, beam, tag, pose, prop } = set;
  const water = ferryWater(root, surfaces);
  for (const side of [-1, 1]) {
    box(root, m.brick, side * 4.34, -1.43, 0, 0.34, 3.61, 18.75);
    box(root, m.copper, side * 4.34, 0.4, 0, 0.44, 0.12, 18.75);
    for (let n = 0; n < 6; n++) {
      const z = -5.75 + n * 2.28;
      prop('branch', side * (3.88 + 0.13 * Math.cos(n)), 0.08, z, 0.41 + (n % 2) * 0.14, side * (0.5 + n));
      oval(root, m.leaf, side * (3.56 + 0.26 * Math.cos(n)), waterline + 0.025, z + 0.32, 0.28, 0.033, 0.24);
    }
  }
  for (const bank of [0, 1]) {
    const z = bankZ(bank),
      side = bank ? -1 : 1;
    box(root, m.brick, 0, -0.84, z, 8.62, 1.75, 1.72);
    for (let i = 0; i < 20; i++) box(root, m.wood, (i - 9.5) * 0.43, 0.14, z, 0.409, 0.19, 1.94);
    for (const x of [-4.07, 4.07]) {
      drum(root, m.wood, x, 0.15, z - side * 0.84, 0.12, 1.34);
      prop('lantern', x, 0.83, z - side * 0.84, 0.86);
    }
    for (const c of passengers) {
      box(root, m.wood, c.x, 0.37, z + side * 0.67, 0.77, 0.27, 0.5);
      tag(c.name, c.x, 0.95, z + side * 0.69, 0.83);
    }
    box(root, m.copper, -0.76, 0.28, z - side * 0.5, 0.78, 0.09, 0.45);
    drum(root, m.iron, -0.76, 0.41, z - side * 0.63, 0.09, 0.28);
    box(root, m.copper, -0.76, 0.54, z - side * 0.63, 0.49, 0.079, 0.11);
    tag(bankNames[bank], 3.48, 1.52, z + 0.69 * side, 1.41);
    prop('flowers', -3.86, 0.26, z + side * 0.5, 0.68);
  }
  const gates = crossings.map((g, j) =>
    [-1, 1].map((side) => {
      const x = g.x + buoyGap * side,
        z = buoyZ(g.at);
      drum(root, m.wood, x, 0.38, z, 0.064, 1.1);
      const bankEdge = side * 4.19;
      beam(root, m.wood, [x, waterline + 0.11, z], [bankEdge, waterline + 0.11, z], 0.14);
      const lamp = oval(root, m.amber, x, 0.97, z, 0.12, 0.14, 0.12);
      for (let k = 0; k < 5; k++) {
        const xx = x + side * (0.16 + k * 0.24),
          zz = z + Math.cos(k * 2.21 + j) * 0.21;
        beam(root, m.leaf, [xx, waterline, zz], [xx + side * 0.13, 0.45 + 0.21 * (k % 3), zz], 0.047);
        oval(root, m.copper, xx + side * 0.14, 0.51 + 0.21 * (k % 3), zz, 0.049, 0.17, 0.049);
      }
      return lamp;
    }),
  );
  const boards = [0, 1].map((i) => {
    const sign = i ? -1 : 1,
      hinge = group(root);
    hinge.position.set(0, quayTop - 0.0375, bankZ(i) - sign * 0.88);
    box(hinge, m.wood, 0, 0, -sign * 0.56, 0.82, 0.075, 1.12);
    for (const x of [-0.32, 0.32]) box(hinge, m.copper, x, 0.046, -sign * 0.56, 0.036, 0.024, 1.12);
    return hinge;
  });
  const skiff = group(root);
  // Five stations give the punt flared sides, a flat bottom and pointed ends.
  const vertices: number[] = [],
    indices: number[] = [];
  for (const [z, w] of hullStations) {
    for (const [x, y] of [
      [-w, 0.31],
      [-w * 0.68, -0.04],
      [w * 0.68, -0.04],
      [w, 0.31],
    ])
      vertices.push(x, y, z);
  }
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) {
      const k = i * 4 + j;
      indices.push(k, k + 4, k + 1, k + 1, k + 4, k + 5);
    }
  const hull = new T.BufferGeometry();
  hull.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  hull.setIndex(indices);
  hull.computeVertexNormals();
  skiff.add(
    new T.Mesh(hull, new T.MeshStandardMaterial({ color: 0x79553a, roughness: 0.77, side: T.DoubleSide })),
  );
  for (let i = -5; i <= 5; i++) {
    const z = i * 0.245,
      w = 0.88 - 0.38 * (Math.abs(i) / 5) ** 1.9;
    box(skiff, m.wood, 0, 0.21, z, 2 * w, 0.09, 0.227);
  }
  for (const sign of [-1, 1]) {
    for (const [ax, az, bx, bz] of [
      [0.12, -1.51, 0.71, -1.15],
      [0.71, -1.15, 0.95, 0],
      [0.95, 0, 0.71, 1.15],
      [0.71, 1.15, 0.12, 1.51],
    ])
      beam(skiff, m.copper, [sign * ax, 0.33, az], [sign * bx, 0.33, bz], 0.06);
  }
  const mast = group(skiff);
  mast.position.set(-0.14, 0.22, -0.36);
  drum(mast, m.wood, 0, 0.96, 0, 0.041, 1.95);
  const sailGeo = new T.BufferGeometry();
  sailGeo.setAttribute(
    'position',
    new T.Float32BufferAttribute([0, 1.88, 0, -0.98, 0.38, 0, -0.06, 0.35, 0, -0.38, 0.84, 0.14], 3),
  );
  sailGeo.setIndex([0, 1, 3, 1, 2, 3, 2, 0, 3]);
  sailGeo.computeVertexNormals();
  const sail = new T.Mesh(
    sailGeo,
    new T.MeshStandardMaterial({ color: 0xc2a77a, side: T.DoubleSide, roughness: 0.92 }),
  );
  mast.add(sail);
  beam(mast, m.copper, [0, 1.94, 0], [-1.02, 0.38, 0], 0.035);
  const tiller = group(skiff);
  tiller.position.set(0.54, 0.35, -0.85);
  beam(tiller, m.copper, [0, 0, 0], [0, 0.49, 0.26], 0.062);
  box(tiller, m.wood, 0, 0.49, 0.31, 0.071, 0.068, 0.34);
  beam(skiff, m.paper, [-0.14, 2.16, -0.36], [-0.65, 0.34, -0.95], 0.018);
  const flag = group(mast);
  flag.position.y = 1.88;
  const pennant = new T.BufferGeometry();
  pennant.setAttribute('position', new T.Float32BufferAttribute([0, 0.23, 0, -0.47, 0.12, 0.06, 0, 0, 0], 3));
  pennant.computeVertexNormals();
  flag.add(new T.Mesh(pennant, new T.MeshStandardMaterial({ color: 0xa55538, side: T.DoubleSide })));
  const cargo = passengers.map(() => group(root));
  const bird = cargo[0];
  oval(bird, m.copper, 0, 0.17, 0, 0.21, 0.19, 0.32);
  oval(bird, m.paper, 0, 0.34, 0.19, 0.146, 0.14, 0.14);
  oval(bird, m.dark, 0, 0.3, 0.34, 0.065, 0.052, 0.11);
  oval(bird, m.dark, 0, 0.16, -0.29, 0.107, 0.061, 0.22);
  for (const sign of [-1, 1]) {
    oval(bird, m.dark, sign * 0.126, 0.37, 0.23, 0.023, 0.026, 0.032);
    oval(bird, m.wood, sign * 0.16, 0.18, 0, 0.073, 0.105, 0.245).rotation.x = -0.19;
  }
  const moth = group(cargo[1]);
  moth.scale.setScalar(0.29);
  const poseWings = silkWings(moth, set);
  oval(moth, m.paper, 0, 0.061, 0, 0.22, 0.17, 0.72);
  const sack = cargo[2];
  oval(sack, m.paper, 0, 0.18, 0, 0.24, 0.23, 0.2);
  drum(sack, m.copper, 0, 0.36, 0, 0.11, 0.064);
  oval(sack, m.leaf, 0.09, 0.41, 0, 0.14, 0.051, 0.075);
  const wake = [-1, 1].map((sign) => {
    const o = oval(root, m.water, 0, 0, 0, 0.058, 0.019, 0.6);
    o.rotation.y = sign * 0.26;
    return o;
  });
  let lastTrim = 0,
    lastPorter = 0,
    lastFacing = Math.PI;
  return (r: MachineRoom, t: number, dt: number): Shot[] => {
    const s = r.ferry,
      atSea = s.phase === 'sail',
      sign = s.bank ? -1 : 1;
    const z = hullZ(s.bank, atSea ? s.travel : 0),
      x = atSea ? s.lane : (s.berthOffset * s.gangway) / gangwayTime;
    flag.rotation.y = (s.bank ? 1 : -1) * (0.29 + 0.17 * Math.sin(t * 5));
    tiller.rotation.y = T.MathUtils.damp(tiller.rotation.y, s.rudder * 0.7, 8, dt);
    const bob = 0.047 * Math.sin(t * 2.45 + z * 0.42);
    const yaw = atSea ? s.yaw : 0;
    skiff.rotation.order = 'YXZ';
    skiff.rotation.y = yaw;
    skiff.position.set(x, waterline + bob, z);
    skiff.rotation.z = atSea ? T.MathUtils.clamp(s.heel * 0.23, -0.3, 0.3) : Math.sin(t * 1.4) * 0.013;
    sail.scale.x = T.MathUtils.damp(sail.scale.x, s.blowing ? 1 : 0.26, 7, dt);
    sail.rotation.y = s.blowing ? 0.31 + 0.11 * Math.sin(t * 6) : 0.1;
    water(t, x, z, s.speed, sign);
    const gx = s.gate < 2 ? (s.bank ? 1 - s.gate : s.gate) : -1;
    gates.forEach((pair, i) => pair.forEach((o) => (o.material = atSea && gx === i ? m.amber : m.blue)));
    const walkTime = gangwayTime - hingeTime;
    const aboard = T.MathUtils.clamp((atSea ? gangwayTime - s.gangway : s.gangway) / walkTime, 0, 1);
    const blend = aboard * aboard * (3 - 2 * aboard);
    const onQuay = atSea ? s.quayX : s.porter;
    const roll = skiff.rotation.z;
    const porterDeck = deckPose(s.trim * 0.6, roll, bob, 0.37, yaw),
      helmDeck = deckPose(0.48, roll, bob, -0.44, yaw);
    const px = T.MathUtils.lerp(onQuay, x + porterDeck.x, blend),
      pz = T.MathUtils.lerp(bankZ(s.bank), z + porterDeck.z, blend);
    const hingeZ = bankZ(s.bank) - sign * 0.88,
      boardEnd = deckPose(-x, roll, bob).y;
    const ramp = T.MathUtils.clamp(((hingeZ - pz) * sign) / 1.12, 0, 1);
    const py =
      ramp < 1
        ? T.MathUtils.lerp(quayTop, boardEnd, ramp)
        : blend === 1
          ? porterDeck.y
          : deckPose((px - x) / Math.cos(roll) + 0.255 * Math.tan(roll), roll, bob).y;
    boards.forEach((b, i) => {
      const active = s.bank === i && (!atSea || s.gangway > 0);
      const mooredAngle = (i ? -1 : 1) * Math.asin((boardEnd - quayTop) / 1.12);
      const lifted = active
        ? T.MathUtils.clamp(atSea ? 1 - s.gangway / hingeTime : (s.gangway - walkTime) / hingeTime, 0, 1)
        : 1;
      b.rotation.x = T.MathUtils.lerp(mooredAngle, (i ? -1 : 1) * 1.29, lifted * lifted * (3 - 2 * lifted));
    });
    const dx = atSea ? (s.trim - lastTrim) * 0.6 : s.porter - lastPorter;
    if (s.gangway > 0) lastFacing = (atSea ? sign : -sign) > 0 ? Math.PI : 0;
    else if (Math.abs(dx) > 0.004) lastFacing = (Math.sign(dx) * Math.PI) / 2;
    const porterSpeed =
      s.gangway > 0
        ? (Math.abs(bankZ(s.bank) - z - 0.37) / walkTime) * 6 * aboard * (1 - aboard)
        : Math.abs(dx) / Math.max(dt, 0.001);
    const porter = pose(0, px, py, pz, lastFacing, s.pressed, t, dt, 0, false, porterSpeed);
    porter.prop.visible = false;
    const helm = pose(
      1,
      x + helmDeck.x,
      helmDeck.y,
      z + helmDeck.z,
      (sign > 0 ? Math.PI : 0) + yaw,
      s.blowing,
      t,
      dt,
      0,
      false,
      0,
    );
    // Roll in world space. Turning the body should never turn the deck slope into pitch.
    for (const [actor, angle] of [
      [porter, ramp === 1 ? roll : 0],
      [helm, roll],
    ] as const) {
      actor.rig.rotation.order = 'ZXY';
      const crossRoll = Math.atan2(Math.sin(angle) * Math.cos(yaw), Math.cos(angle));
      const pitch = Math.asin(Math.sin(angle) * Math.sin(yaw));
      actor.rig.rotation.z = crossRoll;
      actor.rig.rotation.x = pitch;
      actor.shadow.rotation.order = 'ZXY';
      actor.shadow.rotation.z = crossRoll;
      actor.shadow.rotation.x = pitch - Math.PI / 2;
    }
    lastTrim = s.trim;
    lastPorter = s.porter;
    const freightDeck = deckPose(-0.34, roll, bob, 0.81, yaw);
    cargo.forEach((c, i) => {
      if (s.held === i)
        c.position.set(
          T.MathUtils.lerp(px + 0.27, x + freightDeck.x, blend),
          T.MathUtils.lerp(py + 0.51, freightDeck.y, blend),
          T.MathUtils.lerp(pz - 0.12, z + freightDeck.z, blend),
        );
      else c.position.set(passengers[i].x, 0.52, bankZ(s.banks[i]) + (s.banks[i] ? -0.66 : 0.66));
      c.rotation.order = 'YXZ';
      c.rotation.y = s.held === i ? yaw * blend : 0;
      c.rotation.z = s.held === i ? roll * blend : 0;
    });
    bird.rotation.y += 0.38 + Math.sin(t * 1.63) * 0.31;
    poseWings(0.22 + 0.19 * Math.sin(t * 4.5), -0.32 * Math.cos(t * 4.5));
    wake.forEach((o, i) => {
      o.visible = atSea && s.speed > 0.11;
      o.position.set(x + (i ? 0.52 : -0.52), waterline + 0.021, z + sign * (1.46 + s.speed * 0.35));
      o.scale.z = 0.25 + s.speed * 0.63;
    });
    const focusZ = T.MathUtils.lerp(bankZ(s.bank), z - sign * 0.32, blend);
    return [
      [atSea ? x * 0.76 : px * 0.64, 0.68, focusZ, atSea ? 4.65 : 5.15, atSea ? 2.62 : 3.12, 0.14],
      [
        atSea ? x * 0.43 : 0.12,
        0.43,
        atSea ? z - sign * 1.76 : z + sign * 0.64,
        atSea ? (sign < 0 ? 7.64 : 6.82) : 7.15,
        atSea ? (sign < 0 ? 7.48 : 5.7) : 4.75,
        0.13,
      ],
    ];
  };
}
