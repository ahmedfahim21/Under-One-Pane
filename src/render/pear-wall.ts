import * as T from 'three';
import { markerLayer } from './seat-marker.ts';
import { pearFoliage } from './pear-foliage.ts';
import {
  pears,
  rungSpacing,
  lastRung,
  rungZ,
  footOffsets,
  packingBins,
  ripe,
  nearestPear,
  catchX,
  catchHeight,
  hookAtStem,
  type PearWall,
} from '../campaign/rooftops/pear-wall.ts';
import type { MachineRoom } from '../campaign/rooftops/machine-room.ts';
import type { MachineSet, Shot } from './machine-set.ts';

export function pearWallView(set: MachineSet) {
  const { root, mats: m, box, group, oval, drum, prop, tag, pose, beam } = set;
  set.roof(9.55, 4.85);
  const bark = new T.MeshStandardMaterial({ color: 0x78503a, roughness: 0.92, normalMap: m.wood.normalMap });
  const ochre = new T.MeshStandardMaterial({ color: 0xd8a048, roughness: 0.69 });
  const russet = new T.MeshStandardMaterial({ color: 0xab6641, roughness: 0.74 });
  const green = new T.MeshStandardMaterial({ color: 0x75875c, roughness: 0.81 });
  function bough(parent: T.Object3D, points: number[][], radius: number) {
    const curve = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z)));
    const o = new T.Mesh(new T.TubeGeometry(curve, 12, radius, 7, false), bark);
    parent.add(o);
  }
  const leaves = pearFoliage(set);
  // Brick pilasters shelter the bottom tier. The tall lattice opens onto the skyline.
  box(root, m.brick, 0, 0.49, -1.37, 8.71, 0.98, 0.34);
  box(root, m.copper, 0, 0.99, -1.37, 8.82, 0.075, 0.42);
  for (const x of [-3.86, 0, 3.86]) {
    box(root, m.brick, x, 2.27, -1.36, 0.38, 4.54, 0.48);
    box(root, m.iron, x, 4.56, -1.36, 0.51, 0.12, 0.6);
    for (let j = 0; j < 3; j++)
      drum(root, m.copper, x, 1.17 + j * 1.42, -1.01, 0.1, 0.095).rotation.x = Math.PI / 2;
  }
  const trunk = -0.13;
  bough(
    root,
    [
      [0, 0, -0.7],
      [0.14, 0.95, -0.73],
      [trunk, 2.5, -0.77],
      [0.09, 3.64, -0.74],
      [0, 4.78, -0.69],
    ],
    0.17,
  );
  box(root, m.brick, 0, 0.25, -0.83, 1.54, 0.49, 0.94);
  box(root, m.soil, 0, 0.49, -0.83, 1.36, 0.085, 0.81);
  for (let i = -4; i <= 4; i++) {
    box(root, i % 2 ? m.wood : m.copper, i * 0.9, 2.57, -1.03, 0.049, 5.15, 0.061);
    if (i % 2 === 0) drum(root, m.copper, i * 0.9, 5.18, -1.03, 0.097, 0.09);
  }
  for (let j = 0; j < 11; j++)
    box(root, j % 2 ? m.wood : m.copper, 0, 0.4 + j * 0.46, -0.94, 7.63, 0.047, 0.062);
  for (const x of [-4.27, 4.27]) {
    prop('pane', x, 0, -1.49, 1.13);
    prop('lantern', x, 1.91, -1.07, 1.04);
    prop('flowers', x * 0.94, 0.035, -0.44, 0.6);
  }
  const pearShape = new T.LatheGeometry(
    [
      [0, -0.22],
      [0.12, -0.2],
      [0.19, -0.11],
      [0.2, 0],
      [0.16, 0.1],
      [0.085, 0.18],
      [0.056, 0.29],
      [0, 0.3],
    ].map(([x, y]) => new T.Vector2(x, y)),
    22,
  );
  function fruit(parent: T.Object3D, i: number) {
    const g = group(parent),
      skin = new T.Mesh(pearShape, i % 2 ? russet : ochre);
    g.add(skin);
    box(g, bark, 0.022, 0.34, 0, 0.033, 0.14, 0.033).rotation.z = -0.23;
    oval(g, m.leaf, 0.105, 0.35, 0, 0.12, 0.032, 0.066).rotation.z = 0.42;
    for (let n = 0; n < 5; n++)
      oval(g, m.copper, Math.sin(n * 2.32) * 0.132, -0.045 + 0.065 * Math.cos(n), 0.16, 0.012, 0.013, 0.008);
    return { g, skin };
  }
  const limbs = pears.map((p, i) => {
    const side = Math.sign(p.x),
      arm = group(root);
    arm.position.set(0, p.y - 0.57, -0.69);
    bough(
      arm,
      [
        [0, 0, 0],
        [p.x * 0.24, 0.48, -0.04],
        [p.x * 0.64, 0.54, 0.04],
        [p.x, 0.89, 0.18],
        [p.x + side * 0.25, 1.1, 0.19],
      ],
      0.069,
    );
    const flowers: T.Group[] = [];
    for (let j = 0; j < 5; j++) {
      const u = 0.26 + j * 0.14,
        x = p.x * u,
        y = 0.43 + u * 0.44,
        turn = j % 2 ? -1 : 1;
      bough(
        arm,
        [
          [x, y, 0.045],
          [x + side * 0.1, y + 0.13, 0.1],
          [x + side * 0.19, y + 0.19 * turn, 0.22],
        ],
        0.027,
      );
      const flower = leaves(arm, x + side * 0.17, y + 0.18 * turn, 0.19, side, i * 5 + j);
      flowers.push(flower);
    }
    const f = fruit(root, i);
    const tie = group(arm);
    tie.position.set(p.x + side * 0.28, 1.03, 0.18);
    box(tie, m.paper, 0, 0.015, 0, 0.067, 0.36, 0.042).rotation.z = side * 0.24;
    return { arm, ...f, tie, flowers };
  });
  // A hooked orchard ladder rides the upper rail. Boots and treads share one rise and rake.
  const ladder = group(root),
    peak = (lastRung + 2) * rungSpacing;
  box(root, m.iron, 0, peak - 0.07, rungZ(peak) - 0.16, 7.55, 0.09, 0.1);
  for (const side of [-1, 1]) {
    const x = side * 0.34;
    beam(ladder, m.wood, [x, 0.07, rungZ(0)], [x, peak, rungZ(peak)], 0.082);
    drum(ladder, m.dark, x, 0.1, rungZ(0), 0.105, 0.064).rotation.x = Math.PI / 2;
    beam(ladder, m.copper, [x, peak, rungZ(peak)], [x, peak, rungZ(peak) - 0.16], 0.06);
    drum(ladder, m.copper, x, peak, rungZ(peak) - 0.16, 0.085, 0.09).rotation.x = Math.PI / 2;
  }
  for (let n = 1; n <= lastRung + 1; n++) {
    const y = n * rungSpacing;
    box(ladder, m.wood, 0, y - 0.026, rungZ(y), 0.69, 0.052, 0.24);
  }
  for (const z of [0.88, 1.37]) box(root, m.copper, 0, 0.17, z, 7.7, 0.14, 0.055).rotation.z = 0.027;
  box(root, m.wood, 0, 0.071, 1.12, 7.7, 0.068, 0.53).rotation.z = 0.027;
  for (const x of [-3.77, 3.77]) box(root, m.copper, x, 0.2 + x * 0.027, 1.12, 0.075, 0.3, 0.54);
  for (const z of [0.73, 1.61]) box(root, m.iron, 0, 0.055, z, 8.45, 0.075, 0.053);
  const apron = group(root);
  for (const side of [-1, 1]) {
    box(apron, m.wood, 0, 0.23, side * 0.44, 1.15, 0.12, 0.09);
    for (const x of [-0.42, 0.42])
      drum(apron, m.dark, x, 0.16, side * 0.44, 0.09, 0.06).rotation.x = Math.PI / 2;
  }
  for (const side of [-1, 1]) {
    beam(apron, m.wood, [side * 0.36, 0.32, 0.4], [side * 0.36, 0.73, 0.64], 0.053);
    box(apron, m.iron, side * 0.36, 0.74, 0.65, 0.065, 0.065, 0.2);
  }
  const sling = group(apron);
  sling.position.y = 0.34;
  const cloth = new T.PlaneGeometry(1, 1, 12, 8);
  const positions = cloth.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i),
      z = positions.getY(i);
    positions.setXYZ(i, x * 1.22, 0.08 + 0.74 * x * x + 0.21 * z * z, z * 0.73);
  }
  cloth.computeVertexNormals();
  sling.add(
    new T.Mesh(cloth, new T.MeshStandardMaterial({ color: 0xbda982, side: T.DoubleSide, roughness: 0.92 })),
  );
  for (const x of [-0.59, 0.59]) {
    box(apron, m.copper, x, 0.48, 0, 0.045, 0.64, 0.045);
    box(sling, m.wood, x, 0.28, 0, 0.053, 0.048, 0.77);
  }
  const stacks = packingBins.map((b) => {
    const z = -0.02;
    box(root, m.wood, b.x, 0.23, z, 0.96, 0.46, 0.8);
    for (const side of [-1, 1]) box(root, m.copper, b.x + side * 0.42, 0.28, z, 0.045, 0.5, 0.81);
    tag(b.name, b.x, 0.8, z, 1.2);
    return group(root);
  });
  const stored = pears.map((p, i) => {
    const f = fruit(stacks[p.bin], i);
    f.g.scale.setScalar(0.76);
    return f.g;
  });
  function drawFruit(s: PearWall, i: number) {
    const p = pears[i],
      o = limbs[i],
      loose = s.fruit === i,
      storedHere = !!(s.packed & (1 << i));
    o.g.visible = !storedHere;
    o.tie.visible = ripe(s, i) && !loose;
    o.skin.material = ripe(s, i) || loose ? (p.bin ? russet : ochre) : green;
    if (!loose) o.g.position.set(p.x, p.y, -0.42);
    else if (s.phase === 'apron') o.g.position.set(s.trolley, 0.88, 1.12);
    else if (s.phase === 'trough') o.g.position.set(s.x, s.y, 1.12);
    else o.g.position.set(s.x, s.y, T.MathUtils.lerp(-0.42, 1.08, Math.min(1, (p.y - s.y) / (p.y - 1.03))));
    stored[i].visible = storedHere;
    stored[i].position.set(packingBins[p.bin].x + (Math.floor(i / 2) - 1) * 0.23, 0.58, 0.05);
  }
  function targetRing(radius: number, color: number, seat: 0 | 1) {
    const mesh = new T.Mesh(new T.TorusGeometry(radius, 0.025, 8, 48),
      new T.MeshBasicMaterial({ color }));
    mesh.layers.set(markerLayer(seat));
    root.add(mesh);
    return mesh;
  }
  const stemRing = targetRing(0.30, 0xffca78, 0);
  const pearTag = tag('Ripe pear', 0, 0, 0, 1.03);
  pearTag.layers.set(markerLayer(0));
  const forecast = targetRing(0.47, 0x87e4ea, 1);
  forecast.rotation.x = -Math.PI / 2;
  const catchTag = tag('Catch here', 0, 0, 0, 1.12);
  catchTag.layers.set(markerLayer(1));
  const binRing = targetRing(0.52, 0x87e4ea, 1);
  binRing.rotation.x = -Math.PI / 2;
  const hook = group(root);
  box(hook, m.wood, 0, 0.17, 0, 0.045, 0.36, 0.044);
  const blade = new T.Mesh(new T.TorusGeometry(0.088, 0.027, 7, 16, Math.PI * 1.28), m.copper);
  blade.position.set(-0.063, 0.35, 0);
  hook.add(blade);
  let lastTrolley = 0,
    previousMask = -1,
    priorTime = -1,
    tipAt = -10,
    tipped = -1,
    tipFrom = 0,
    cuts = 0,
    cutAt = -10;
  return (r: MachineRoom, t: number, dt: number): Shot[] => {
    const s = r.orchard;
    if (t < priorTime) {
      previousMask = -1;
      tipAt = -10;
      cutAt = -10;
      cuts = s.cuts;
    }
    if (previousMask >= 0 && previousMask !== s.packed) {
      tipped = pears.findIndex((_, i) => (s.packed & (1 << i)) !== 0 && !(previousMask & (1 << i)));
      tipAt = t;
      tipFrom = s.trolley;
    }
    if (s.cuts > cuts) cutAt = t;
    cuts = s.cuts;
    previousMask = s.packed;
    priorTime = t;
    const pour = T.MathUtils.clamp((t - tipAt) / 0.54, 0, 1);
    limbs.forEach((o, i) => {
      const cut = s.packed & (1 << i) || s.fruit === i;
      o.arm.rotation.z = T.MathUtils.damp(
        o.arm.rotation.z,
        Math.sign(pears[i].x) * (cut ? 0.1 : 0.008 * Math.sin(t + i)),
        6,
        dt,
      );
      for (const blossom of o.flowers) {
        blossom.scale.setScalar(T.MathUtils.damp(blossom.scale.x, cut ? 1.12 : 0.035, 4, dt));
      }
      drawFruit(s, i);
    });
    if (tipped >= 0 && pour < 1) {
      const pile = stored[tipped].position;
      pile.set(
        T.MathUtils.lerp(tipFrom, pile.x, pour),
        T.MathUtils.lerp(0.92, pile.y, pour) + 0.39 * Math.sin(Math.PI * pour),
        T.MathUtils.lerp(1.12, pile.z, pour),
      );
    }
    apron.position.set(s.trolley, 0, 1.17);
    sling.position.y = T.MathUtils.damp(
      sling.position.y,
      s.phase === 'trough' ? 0.16 : s.apron || s.phase === 'apron' ? 0.64 : 0.34,
      9,
      dt,
    );
    sling.rotation.z = T.MathUtils.damp(
      sling.rotation.z,
      -Math.sign(tipFrom) * 0.72 * Math.sin(Math.PI * pour),
      8,
      dt,
    );
    const i = s.fruit >= 0 ? s.fruit : nearestPear(s);
    const marked = hookAtStem(s, i);
    stemRing.visible = pearTag.visible = i >= 0 && s.phase === 'tree';
    forecast.visible = catchTag.visible = i >= 0 && (s.phase === 'tree' || s.phase === 'fall' || s.phase === 'trough');
    binRing.visible = i >= 0 && s.phase === 'apron';
    const catchTarget = s.phase === 'trough' ? s.x : i >= 0 ? catchX(i) : s.trolley;
    const nellTarget = binRing.visible ? packingBins[pears[i].bin].x : catchTarget;
    if (stemRing.visible) {
      stemRing.position.set(pears[i].x, pears[i].y + 0.04, -0.4);
      pearTag.position.set(pears[i].x, pears[i].y + 0.61, -0.31);
    }
    if (forecast.visible) {
      const inGutter = s.phase === 'trough';
      forecast.position.set(catchTarget, inGutter ? s.y + 0.1 : catchHeight, 1.12);
      set.letter(catchTag, inGutter ? 'Scoop here' : 'Catch here');
      catchTag.position.set(catchTarget, forecast.position.y + 0.55, 1.1);
    }
    if (binRing.visible) binRing.position.set(nellTarget, 0.48, -0.02);
    ladder.position.x = s.climber;
    const bootsZ = rungZ(s.height) + 0.064;
    hook.position.set(s.climber + 0.18, s.height + 0.56, bootsZ - 0.27);
    hook.rotation.z = (marked ? -0.23 : 0.27) - 0.65 * Math.sin(Math.PI * Math.min(1, (t - cutAt) / 0.3));
    const climbing = s.height > 0;
    const ivo = pose(
      0,
      s.climber,
      s.height,
      bootsZ,
      Math.PI,
      s.snipHeld,
      t,
      dt,
      0,
      climbing,
      climbing ? 0 : Math.abs(s.pushSpeed),
    );
    ivo.prop.visible = false;
    ivo.sidestep.value = Math.sign(s.pushSpeed);
    if (climbing) {
      ivo.stride.value = 0;
      ivo.body.position.y = 0;
      ivo.body.rotation.set(0, 0, 0);
      ivo.feet.value.set(...footOffsets(s.height)).divideScalar(ivo.body.children[0].scale.y);
    }
    const nell = pose(1, s.trolley, 0, 1.94, Math.PI, s.apron, t, dt);
    nell.prop.visible = false;
    nell.sidestep.value = Math.sign(s.trolley - lastTrolley);
    lastTrolley = s.trolley;
    const high = s.fruit >= 0 ? pears[s.fruit].y : i >= 0 ? pears[i].y : 2.55;
    const pearX = stemRing.visible ? pears[i].x : s.climber;
    const aimY = stemRing.visible ? T.MathUtils.lerp(s.height + 0.79, high, 0.38) : s.height + 0.79;
    return [
      [T.MathUtils.lerp(s.climber, pearX, 0.46), aimY, -0.36,
        4.68 + Math.abs(pearX - s.climber) * 0.63 + Math.abs(aimY - s.height - 0.79), 1.48, 0.21],
      [
        T.MathUtils.lerp(s.trolley, nellTarget, 0.47),
        1.15 + Math.max(0, high - 2.55) * 0.26,
        0.68,
        6.66 + Math.max(0, high - 2.55) * 0.77 + Math.abs(nellTarget - s.trolley) * 0.68,
        2.42,
        -0.18,
      ],
    ];
  };
}
