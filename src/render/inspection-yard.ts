import * as T from 'three';
import { brakeTravel } from './mechanical-motion.ts';
import { yardWorks } from './yard-works.ts';
import { railDrainage } from './rail-drainage.ts';
import { plantDrifts, vergePlanting } from './field-planting.ts';
import { railClearance, yardGround } from './yard-ground.ts';
import { meshBounds } from './orbit.ts';
import {
  jointDistance,
  jointFraction,
  junctions,
  lines,
  sidings,
  otherEnd,
  trolleyPosition,
  type Grid,
} from '../campaign/expeditions/rail-grid.ts';
import type { FieldScene } from '../campaign/expeditions/field-scenes.ts';
import type { RoofKit, RoofModels } from './roof-kit.ts';
import { copyRig, gait, type Gardener } from './actors.ts';

const sleeperStacks = [[-25, -9], [-21, 11], [19, 9], [18, 36]];

function junctionSignPosition(x: number, z: number) {
  let best = { x, z }, clearance = -1;
  for (let direction = 0; direction < 32; direction++) {
    const angle = direction * Math.PI / 16;
    const candidate = { x: x + 3.2 * Math.cos(angle), z: z + 3.2 * Math.sin(angle) };
    const gap = railClearance(candidate.x, candidate.z);
    if (gap > clearance + 0.001) {
      best = candidate;
      clearance = gap;
    }
  }
  return best;
}

export function inspectionYard(march: T.Group, kit: RoofKit, models: RoofModels, gardeners: Gardener[]) {
  const { box, drum, group, oval, label, letter, mats: m } = kit;
  const blockers: T.Object3D[] = [];
  function install(
    parent: T.Object3D,
    model: T.Object3D,
    x: number,
    y: number,
    z: number,
    size: number,
    yaw = 0,
  ) {
    const o = model.clone(true);
    o.position.set(x, y, z);
    o.scale.multiplyScalar(size);
    o.rotation.y = yaw;
    parent.add(o);
    if (model !== models.cart) blockers.push(o);
    return o;
  }
  // Matching UV density on the foundations avoids stretching one plank across the whole yard.
  const ballast = new T.MeshStandardMaterial({ color: 0x454749, roughness: 0.96 });
  box(march, ballast, 0, -0.72, 7, 110, 1.22, 85);
  yardGround(march, kit);
  const drain = railDrainage(march, kit);
  const verge = plantDrifts(march, vergePlanting(), true);
  const works = yardWorks(march, kit);
  function masonry(parent: T.Object3D, x: number, y: number, z: number, w: number, h: number, d: number) {
    const geom = new T.BoxGeometry(w, h, d),
      uv = geom.attributes.uv;
    for (let j = 0; j < uv.count; j++) {
      const face = Math.floor(j / 4),
        span = face < 2 ? d : w;
      uv.setXY(j, (uv.getX(j) * span) / 2.65, (uv.getY(j) * (face === 2 || face === 3 ? d : h)) / 2.65);
    }
    const block = new T.Mesh(geom, m.brick);
    block.position.set(x, y, z);
    parent.add(block);
    blockers.push(block);
  }
  const substation = group(march);
  substation.position.set(-37, -0.12, -27);
  masonry(substation, 0, 1.8, 0, 6.6, 3.6, 3.8);
  box(substation, m.roofSlate, 0, 3.65, 0, 7, 0.19, 4.12);
  for (const x of [-2.2, 0, 2.2]) {
    box(substation, m.dark, x, 1.96, 1.92, 1.65, 2.04, 0.12);
    box(substation, m.wornSteel, x, 2.03, 2.02, 1.42, 1.8, 0.06);
    box(substation, m.copper, x, 2.03, 2.075, 0.075, 1.8, 0.065);
    box(substation, m.copper, x, 1.98, 2.075, 1.42, 0.075, 0.065);
  }
  install(substation, models.pipe, -3.13, 0.15, 2.1, 0.86);
  install(substation, models.reelProp, 2.45, 0.05, 2.65, 0.89);
  const porch = box(substation, m.amber, 0, 3.05, 2.13, 0.73, 0.18, 0.23);
  const windows: T.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    if (i === 1 || i === 2) continue; // The long glass dispatch house takes these two frontage bays.
    const block = group(march),
      back = i < 7,
      d = back ? i : i - 7;
    block.position.set(back ? -47 + d * 14 : 48, 0, back ? -31.5 : -16 + d * 14);
    block.rotation.y = back ? 0.04 * ((i % 3) - 1) : -Math.PI / 2;
    const height = 3.6 + (i % 3) * 1.1;
    masonry(block, 0, height / 2, 0, 9, height, 3.5);
    box(block, m.dark, 0, height, 0, 9.45, 0.37, 3.92);
    for (const x of [-3.1, -1.1, 1.1, 3.1]) {
      box(block, m.dark, x, 2.4, 1.77, 1.35, 1.7, 0.11);
      windows.push(box(block, m.blue, x, 2.38, 1.85, 1.1, 1.46, 0.055));
      box(block, m.iron, x, 2.42, 1.9, 1.11, 0.085, 0.06);
    }
    // Ridge, slates, chimney pots and gutter make a row of inhabited railway cottages.
    for (const side of [-1, 1]) {
      const roof = box(block, m.roofSlate, 0, height + 0.46, side * 0.98, 9.46, 0.18, 2.22);
      roof.rotation.x = side * 0.37;
    }
    box(block, m.copper, 0, height + 0.89, 0, 9.5, 0.13, 0.14);
    const chimneyX = i % 2 ? 2.6 : -2.5;
    masonry(block, chimneyX, height + 1.01, -0.4, 0.94, 1.65, 0.72);
    for (const shift of [-0.23, 0.23])
      drum(block, m.copper, chimneyX + shift, height + 2.01, -0.4, 0.17, 0.46);
    box(block, m.wood, 0, 0.22, 2.52, 9.28, 0.45, 1.75);
    const doorX = i % 2 ? 1.9 : -1.9;
    box(block, m.dark, doorX, 1.47, 1.82, 0.87, 2.06, 0.17);
    for (const x of [-4.21, 4.21]) box(block, m.iron, x, 1.52, 3.21, 0.08, 2.65, 0.08);
    box(block, m.iron, 0, 2.94, 2.6, 9.33, 0.115, 1.85).rotation.x = 0.12;
    if (i % 2 === 0) install(block, models.pipe, -4.4, 0.08, 1.78, 1.12);
  }
  // Cable troughs and sleepers sit on the ballast; paths between points remain legible from the chart.
  const trough = new T.MeshStandardMaterial({ color: 0x3f4547, metalness: 0.66, roughness: 0.68 });
  for (const z of [-28.3, 32.4]) {
    box(march, trough, 0, -0.03, z, 86, 0.11, 0.43);
    for (let i = 0; i < 21; i++) box(march, m.copper, i * 4 - 40, 0.037, z, 0.06, 0.025, 0.43);
  }
  const wireZ = -34.7;
  for (const x of [-44, -16, 10, 39]) {
    box(march, m.iron, x, 4.1, wireZ, 0.17, 8.25, 0.17);
    box(march, m.copper, x, 7.88, wireZ, 1.45, 0.12, 0.14);
    for (const side of [-0.48, 0.48]) oval(march, m.paper, x + side, 8.03, wireZ, 0.11, 0.16, 0.11);
  }
  for (const [a, b] of [
    [-44, -16],
    [-16, 10],
    [10, 39],
  ]) {
    for (const offset of [-0.48, 0.48]) {
      const shape = new T.CatmullRomCurve3([
        new T.Vector3(a + offset, 8.03, wireZ),
        new T.Vector3((a + b) / 2 + offset, 6.95, wireZ + 0.1),
        new T.Vector3(b + offset, 8.03, wireZ),
      ]);
      march.add(new T.Mesh(new T.TubeGeometry(shape, 12, 0.035, 5, false), m.dark));
    }
  }
  // The platelayers keep stacked sleepers and spare rail on the aprons between the lines.
  // Instance them once for both split-screen cameras.
  const timber = new T.InstancedMesh(new T.BoxGeometry(2.28, 0.18, 0.29), m.wood, 64);
  const spare = new T.InstancedMesh(new T.BoxGeometry(0.11, 0.15, 4.15), m.iron, 24);
  timber.name = 'Stored sleepers';
  spare.name = 'Stored rails';
  const tieTransform = new T.Object3D();
  sleeperStacks.forEach(([x, z], k) => {
    for (let j = 0; j < 16; j++) {
      tieTransform.rotation.y = 0.08 * k + ((Math.floor(j / 4) % 2) * Math.PI) / 2;
      const slide = ((j % 4) - 1.5) * 0.39;
      tieTransform.position.set(
        x + Math.sin(tieTransform.rotation.y) * slide,
        0.09 + 0.18 * Math.floor(j / 4),
        z + Math.cos(tieTransform.rotation.y) * slide,
      );
      tieTransform.updateMatrix();
      timber.setMatrixAt(k * 16 + j, tieTransform.matrix);
    }
    for (let j = 0; j < 6; j++) {
      tieTransform.rotation.y = k * 0.16;
      tieTransform.position.set(x + 3.4 + j * 0.23, 0.07, z);
      tieTransform.updateMatrix();
      spare.setMatrixAt(k * 6 + j, tieTransform.matrix);
    }
  });
  march.add(timber, spare);
  const rails = lines.map(([a, b], index) => {
    const [x, z] = junctions[a],
      [xx, zz] = junctions[b],
      dx = xx - x,
      dz = zz - z,
      len = Math.hypot(dx, dz);
    const g = group(march);
    g.position.set((x + xx) / 2, 0, (z + zz) / 2);
    g.rotation.y = Math.atan2(dx, dz);

    const ties = new T.InstancedMesh(new T.BoxGeometry(1.45, 0.11, 0.23), m.wood, Math.floor(len / 0.91));
    const matrix = new T.Matrix4();
    for (let t = 0; t < ties.count; t++) {
      matrix.makeTranslation(0, -0.05, -len / 2 + (t + 0.5) * 0.91);
      ties.setMatrixAt(t, matrix);
    }
    g.add(ties);
    const seats = new T.InstancedMesh(new T.BoxGeometry(0.25, 0.052, 0.2), trough, ties.count * 2);
    for (let j = 0; j < ties.count; j++)
      for (let side = 0; side < 2; side++) {
        matrix.makeTranslation(side ? 0.47 : -0.47, 0.036, -len / 2 + (j + 0.5) * 0.91);
        seats.setMatrixAt(j * 2 + side, matrix);
      }
    g.add(seats);
    const live = box(g, m.copper, 0, 0, 0, 0.21, 0.16, len);
    for (const side of [-0.47, 0.47]) {
      box(g, trough, side, 0.071, 0, 0.071, 0.12, len);
      box(g, m.wornSteel, side, 0.132, 0, 0.115, 0.043, len);
    }
    // Timber barrow crossings, grated wash lanes and cable boxes identify the different work bays.
    // All deck infill stays below the railhead. Leave the centre conductor and splice stripe exposed.
    if ([0, 4, 7, 11, 14, 16].includes(index)) {
      const crossing = -len * 0.23;
      const wash = index === 4 || index === 16;
      const slats = new T.InstancedMesh(
        new T.BoxGeometry(wash ? 0.1 : 0.23, 0.1, 2.35),
        wash ? trough : m.wood,
        10,
      );
      for (let side = 0; side < 2; side++)
        for (let n = 0; n < 5; n++) {
          matrix.makeTranslation((side ? 1 : -1) * (0.71 + n * (wash ? 0.2 : 0.245)), 0.002, crossing);
          slats.setMatrixAt(side * 5 + n, matrix);
        }
      g.add(slats);
      for (const sign of [-1, 1]) box(g, m.dark, sign * 1.21, -0.028, crossing, 1.24, 0.065, 2.48);
    } else if ([2, 6, 9, 12].includes(index)) {
      const z = len * 0.23,
        side = index % 2 ? 1 : -1;
      box(g, trough, side * 0.91, 0.025, z, 0.42, 0.11, 1.18);
      for (const end of [-1, 1]) box(g, m.copper, side * 0.91, 0.084, z + end * 0.43, 0.41, 0.038, 0.06);
    }
    const joint = box(g, m.paper, 0, 0.103, len * (jointFraction - 0.5), 1.65, 0.075, 1.1);
    for (const stripe of [-0.33, 0.33])
      box(g, m.dark, 0, 0.151, len * (jointFraction - 0.5) + stripe, 1.64, 0.025, 0.12);
    const signal = group(g);
    signal.name = 'Splice signal';
    const signalSide = index % 2 ? 1 : -1;
    signal.rotation.y = signalSide < 0 ? Math.PI : 0;
    signal.position.set(signalSide * 2.65, 0, len * (jointFraction - 0.5));
    box(signal, m.iron, 0, 1.55, 0, 0.15, 3.1, 0.16);
    box(signal, m.dark, 0, 2.93, 0, 0.58, 0.79, 0.37);
    const lens = oval(signal, m.copper, 0, 2.94, 0.19, 0.195, 0.2, 0.1);
    const arm = group(signal);
    arm.position.set(0, 2.46, 0);
    box(arm, m.paper, 0.5, 0, 0, 1.06, 0.16, 0.13);
    box(arm, m.copper, 0.74, 0, 0.003, 0.12, 0.18, 0.15);
    blockers.push(signal);
    return { live, joint, lens, arm };
  });
  junctions.forEach(([x, z], i) => {
    drum(march, m.dark, x, 0.07, z, 1.2, 0.29);
    const sign = label(march);
    letter(sign, String.fromCharCode(65 + i), true);
    const post = junctionSignPosition(x, z);
    sign.position.set(post.x, 2.6, post.z);
    sign.scale.set(0.74, 0.74, 1);
    sign.layers.set(2);
    const chartSign = sign.clone();
    chartSign.position.set(x - 1.9, 2.6, z - 0.8);
    chartSign.layers.set(1);
    chartSign.scale.set(3.2, 3.2, 1);
    march.add(chartSign);
    blockers.push(box(march, m.iron, post.x, 1.16, post.z, 0.1, 2.32, 0.1));
  });
  const trolley = group(march);
  install(trolley, models.cart, 0, 0.04, 0, 1.55, -Math.PI / 2);
  const passengers = gardeners.map((g, i) => {
    const side = i ? 1 : -1;
    box(trolley, m.wood, side * 0.73, 0.33, -0.04, 0.58, 0.13, 1.53);
    box(trolley, m.copper, side * 1.01, 0.31, -0.04, 0.045, 0.14, 1.56);
    for (const z of [-0.65, 0.62]) box(trolley, m.iron, side * 0.6, 0.22, z, 0.8, 0.11, 0.12);
    const player = copyRig(g, trolley);
    player.shadow.visible = false;
    player.prop.visible = false;
    player.rig.position.set(side * 0.76, 0.395, -0.19);
    player.rig.rotation.y = -side * 0.27;
    return player;
  });
  const riders = passengers.map(() => new T.Vector3());
  const handle = group(trolley);
  handle.position.set(0.75, 0.53, 0.35);
  box(handle, m.copper, 0, 0.33, 0, 0.085, 0.72, 0.09);
  box(handle, m.wood, 0, 0.67, 0, 0.45, 0.12, 0.14);
  const brakeRod = box(trolley, m.wornSteel, 0.64, 0.25, 0.24, 0.057, 0.06, 1.36);
  const brakeShoes = [-0.52, 0.59].map(z => box(trolley, m.copper, 0.54, 0.16, z, 0.15, 0.14, 0.2));
  const brakeLoad = brakeTravel();
  const headlamp = oval(trolley, m.amber, 0, 0.78, 1.04, 0.2, 0.2, 0.11);
  const shoe = group(trolley);
  shoe.position.set(-0.78, 0.87, 0.55);
  box(trolley, m.iron, -0.72, 0.6, 0.55, 0.084, 0.55, 0.095);
  for (const z of [0.48, 0.62]) drum(trolley, m.copper, -0.72, 0.34, z, 0.065, 0.095);
  // The indicator works a spring-loaded pickup immediately above the live centre rail.
  const pickup = group(trolley);
  pickup.position.set(0, 0.13, 1.21);
  box(pickup, m.copper, 0, 0, 0, 0.14, 0.065, 0.54);
  box(pickup, m.iron, 0, 0.13, -0.08, 0.055, 0.27, 0.065).rotation.x = -0.28;
  box(trolley, m.wornSteel, -0.3, 0.31, 1.06, 0.75, 0.075, 0.09);
  box(shoe, m.dark, 0, 0, 0, 0.67, 0.1, 0.31);
  const needle = box(shoe, m.copper, 0, 0.09, 0, 0.09, 0.15, 0.27);
  const notch = box(shoe, m.paper, 0, 0.066, 0, 0.065, 0.06, 0.31);
  let lastNode = -1,
    clock = 0;
  const cameraSolids = blockers.map(meshBounds).concat(works.cameraSolids);
  const update = (s: Grid, dt: number, sequence?: FieldScene, time = 0) => {
    const p = trolleyPosition(s),
      choice = s.edge < 0 ? sidings(s.node)[s.choice] : s.edge;
    const dest = junctions[otherEnd(choice, s.node)],
      source = junctions[s.node];
    const heading = Math.atan2(dest[0] - source[0], dest[1] - source[1]);
    if (lastNode < 0) trolley.rotation.y = heading;
    const turn = Math.atan2(Math.sin(heading - trolley.rotation.y), Math.cos(heading - trolley.rotation.y));
    trolley.rotation.y += turn * (1 - Math.exp(-6 * dt));
    trolley.position.set(p.x, 0.015, p.z);
    clock += dt;
    drain(clock, s.lit);
    verge(clock);
    works.update(s.lit, dt);
    const heldAtJoint = s.edge >= 0 && !s.spliced && s.speed < 0.24
      && Math.abs(s.travel - jointDistance(s)) < 0.6;
    const load = brakeLoad(s.speed, dt, s.tripped || heldAtJoint);
    const braking = load > 0.3;
    handle.rotation.x = 0.2 - 0.86 * load;
    brakeRod.position.z = 0.24 - 0.12 * load;
    for (const block of brakeShoes) block.position.x = 0.54 - 0.072 * load;
    const shake = s.tripped ? 0.055 * Math.sin(clock * 26) : 0.012 * Math.sin(s.travel * 6) * s.speed;
    trolley.rotation.x = T.MathUtils.damp(trolley.rotation.x, shake, 12, dt);
    passengers.forEach((player, i) => {
      const engage =
        i === 1 ? braking : (!s.spliced && s.edge >= 0) || (sequence === 'inspection' && time > 3.5);
      gait(player, 0, 0, engage, dt);
      player.body.rotation.x = T.MathUtils.damp(player.body.rotation.x, engage ? 0.18 : -0.05, 8, dt);
      player.body.rotation.z = T.MathUtils.damp(
        player.body.rotation.z,
        T.MathUtils.clamp(turn * 0.09 + shake, -0.18, 0.18),
        8,
        dt,
      );
    });
    const selection = s.edge < 0 ? s.choice / Math.max(1, sidings(s.node).length - 1) * 2 - 1 : s.wheel;
    needle.position.x = T.MathUtils.damp(needle.position.x, selection * 0.26, 12, dt);
    pickup.position.y = T.MathUtils.damp(pickup.position.y, s.spliced ? 0.113 : 0.18, 8, dt);
    notch.position.x = (choice % 2 ? 0.72 : -0.72) * 0.26;
    const complete = s.lit.toString(2).replace(/0/g, '').length;
    const cascade =
      sequence === 'current'
        ? 0.65 + 0.35 * T.MathUtils.smoothstep(time, 2.8, 6.7)
        : (0.65 * complete) / lines.length;
    windows.forEach((w, i) => {
      w.material = i / windows.length < cascade ? m.amber : m.blue;
    });
    porch.material = s.lit || (sequence === 'inspection' && time > 3.4) ? m.amber : m.blue;
    headlamp.material =
      s.edge >= 0 || (sequence === 'inspection' && time > 3.2) || sequence === 'current' ? m.amber : m.paper;
    rails.forEach(({ live, joint, lens, arm }, i) => {
      const lit = !!(s.lit & (1 << i)),
        selected = choice === i;
      live.material = lit ? m.amber : selected ? m.copper : m.iron;
      joint.visible = !lit;
      lens.material = lit ? m.amber : selected ? m.paper : m.copper;
      arm.rotation.z = T.MathUtils.damp(arm.rotation.z, lit ? 1.12 : selected ? 0.46 : 0, 8, dt);
    });
    lastNode = s.node;
    passengers.forEach((player, i) => player.rig.getWorldPosition(riders[i]));
    return { x: p.x, y: 0.88, z: p.z, riders };
  };
  return { update, cameraSolids };
}
