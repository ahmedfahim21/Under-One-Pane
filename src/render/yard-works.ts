import * as T from 'three';
import type { RoofKit } from './roof-kit.ts';
import { meshBounds } from './orbit.ts';

// Landmarks occupy the working islands between the sidings. Each one has a local supply circuit.
export function yardWorks(parent: T.Group, kit: RoofKit) {
  const { box, drum, oval, group, mats: m } = kit;
  const ceramic = new T.MeshStandardMaterial({ color: 0xb16d50, roughness: 0.83 });
  const cream = new T.MeshStandardMaterial({ color: 0xd8cab0, roughness: 0.71 });
  const green = new T.MeshStandardMaterial({ color: 0x476956, metalness: 0.36, roughness: 0.48 });
  const pane = new T.MeshPhysicalMaterial({
    color: 0x9fc2ba,
    transparent: true,
    opacity: 0.39,
    metalness: 0.14,
    roughness: 0.22,
    clearcoat: 0.7,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const leaves = [0x566e43, 0x70864f, 0x819465].map(
    (color) => new T.MeshStandardMaterial({ color, roughness: 0.82 }),
  );
  const cone = new T.CylinderGeometry(1, 0.64, 1, 14);
  const lots: T.Group[] = [],
    vents: { part: T.Group; edge: number }[] = [],
    lamps: { part: T.Mesh; edge: number }[] = [];
  const moving = new Set<T.Object3D>();
  let pump: T.Group;
  function island(name: string, x: number, z: number, yaw = 0) {
    const lot = group(parent);
    lot.name = name;
    lot.position.set(x, -0.095, z);
    lot.rotation.y = yaw;
    lots.push(lot);
    return lot;
  }
  function beam(p: T.Group, mat: T.Material, a: number[], b: number[], w: number, d = w) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b);
    const o = box(p, mat, 0, 0, 0, w, start.distanceTo(end), d);
    o.position.copy(start).lerp(end, 0.5);
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), end.sub(start).normalize());
    return o;
  }
  function pipe(p: T.Group, x: number, y: number, z: number, r: number, length: number, across = false) {
    const barrel = drum(p, m.copper, x, y, z, r, length);
    if (across) barrel.rotation.z = Math.PI / 2;
    for (const sign of [-1, 1]) {
      const collar = drum(
        p,
        green,
        x + (across ? sign * length * 0.43 : 0),
        y + (across ? 0 : sign * length * 0.43),
        z,
        r * 1.19,
        0.06,
      );
      if (across) collar.rotation.z = Math.PI / 2;
    }
  }
  function plant(p: T.Group, x: number, y: number, z: number, i: number, size = 1) {
    const clay = new T.Mesh(cone, ceramic);
    clay.position.set(x, y + 0.19 * size, z);
    clay.scale.set(0.24 * size, 0.38 * size, 0.24 * size);
    p.add(clay);
    drum(p, ceramic, x, y + 0.36 * size, z, 0.254 * size, 0.065 * size);
    drum(p, m.soil, x, y + 0.395 * size, z, 0.215 * size, 0.023);
    for (let j = 0; j < 6; j++) {
      const angle = j * 2.4 + i * 0.64,
        h = (0.24 + 0.07 * Math.cos(i + j)) * size;
      const leaf = oval(
        p,
        leaves[(j + i) % 3],
        x + Math.sin(angle) * 0.12 * size,
        y + 0.43 * size + h * 0.6,
        z + Math.cos(angle) * 0.12 * size,
        0.075 * size,
        h,
        0.034 * size,
      );
      leaf.rotation.order = 'YXZ';
      leaf.rotation.set(0.55 + (j % 3) * 0.22, angle, 0, 'YXZ');
    }
  }
  function plankBench(p: T.Group, x: number, z: number, length: number) {
    for (const offset of [-0.34, 0, 0.34]) box(p, m.wood, x, 0.88, z + offset, length, 0.105, 0.32);
    for (const sign of [-1, 1])
      for (const side of [-1, 1])
        box(p, green, x + sign * (length / 2 - 0.18), 0.42, z + side * 0.36, 0.1, 0.84, 0.1);
    box(p, green, x, 0.29, z - 0.36, length - 0.2, 0.08, 0.08);
  }
  function glazingHouse(x: number, z: number, bays: number, edge: number, yaw = 0) {
    const p = island('Propagation house', x, z, yaw),
      span = bays * 1.23,
      depth = 3.65,
      eave = 2.2,
      ridge = 3.47;
    box(p, m.brick, 0, 0.24, 0, span + 0.24, 0.48, depth + 0.2);
    box(p, green, 0, 0.51, 0, span + 0.3, 0.1, depth + 0.27);
    const slope = Math.atan2(ridge - eave, depth / 2),
      raf = Math.hypot(depth / 2, ridge - eave);
    for (const side of [-1, 1]) {
      const sz = (side * depth) / 2;
      box(p, green, 0, eave, sz, span + 0.3, 0.12, 0.15);
      box(p, green, 0, 1.21, sz, span, 0.054, 0.058);
      box(p, pane, 0, 1.37, sz, span, 1.62, 0.03);
      pipe(p, span / 2 - 0.1, 1.05, sz + 0.1, 0.065, 2.02);
      for (let i = 0; i < bays; i++) {
        const cx = (i + 0.5) * 1.23 - span / 2;
        const sash = group(p);
        sash.position.set(cx, ridge, 0);
        const panel = box(sash, pane, 0, -(ridge - eave) / 2, sz / 2, 1.19, 0.038, raf - 0.025);
        panel.rotation.x = side * slope;
        for (const u of [-0.594, 0.594]) beam(sash, green, [u, 0, 0], [u, eave - ridge, sz], 0.048);
        box(sash, green, 0, eave - ridge, sz, 1.22, 0.055, 0.055);
        if (side === 1 && i % 3 === 1) {
          moving.add(sash);
          vents.push({ part: sash, edge });
        }
      }
      for (let i = 0; i <= bays; i++) {
        const xx = i * 1.23 - span / 2;
        box(p, green, xx, 1.35, sz, 0.067, 1.73, 0.085);
        if (i % 2 === 0) box(p, cream, xx, 2.24, sz, 0.1, 0.12, 0.13);
      }
      plankBench(p, 0, side * 0.97, span - 0.68);
      for (let i = 0; i < bays; i++)
        plant(p, -span / 2 + 0.62 + 1.23 * i, 0.94, side * 0.97, i, 0.83 + (i % 3) * 0.1);
    }
    box(p, green, 0, ridge, 0, span + 0.24, 0.1, 0.12);
    for (const side of [-1, 1]) {
      const xx = (side * span) / 2;
      box(p, pane, xx, 1.37, 0, 0.035, 1.65, depth);
      for (const zz of [-0.56, 0.56]) box(p, green, xx, 1.39, zz, 0.08, 1.81, 0.07);
      beam(p, cream, [xx, eave, -depth / 2], [xx, ridge, 0], 0.078);
      beam(p, cream, [xx, eave, depth / 2], [xx, ridge, 0], 0.078);
      box(p, green, xx, eave, 0, 0.09, 0.085, depth);
      for (const zz of [-1.1, 0, 1.1])
        box(
          p,
          green,
          xx,
          eave + ((ridge - eave) * (1 - Math.abs(zz) / (depth / 2))) / 2,
          zz,
          0.055,
          (ridge - eave) * (1 - Math.abs(zz) / (depth / 2)),
          0.055,
        );
      oval(p, m.copper, xx, ridge + 0.2, 0, 0.073, 0.19, 0.073);
    }
    const lantern = oval(p, m.blue, span / 2 + 0.12, 1.93, 0.8, 0.12, 0.18, 0.12);
    moving.add(lantern);
    lamps.push({ part: lantern, edge });
  }
  glazingHouse(-22, -32, 10, 0);
  glazingHouse(-22, -12, 6, 3, 0.08);
  glazingHouse(23, 12, 5, 13, -0.13);
  function potting(x: number, z: number, yaw: number) {
    const p = island('Potting and dispatch benches', x, z, yaw);
    plankBench(p, -0.5, -0.55, 4.9);
    for (let i = 0; i < 7; i++) plant(p, -2.53 + i * 0.66, 0.94, -0.55, i, 0.69 + (i % 3) * 0.13);
    for (const xx of [-2.6, 1.56]) box(p, green, xx, 1.52, -1.07, 0.085, 3.04, 0.085);
    const roof = box(p, green, -0.52, 2.89, -0.4, 4.88, 0.1, 1.85);
    roof.rotation.x = 0.17;
    for (let j = 0; j < 4; j++) {
      const cx = -1.98 + j * 1.08;
      box(p, m.wood, cx, 0.14, 0.71, 0.95, 0.25, 0.74);
      for (let row = 0; row < 2; row++)
        for (let col = 0; col < 3; col++)
          plant(p, cx + (col - 1) * 0.25, 0.26, 0.71 + (row - 0.5) * 0.31, j + col, 0.42);
      for (const side of [-1, 1]) box(p, cream, cx + side * 0.45, 0.28, 0.71, 0.04, 0.29, 0.76);
    }
  }
  potting(0, -12, -0.15);
  potting(-22, 12, 1.28);
  const water = island('Irrigation header', 24, -9);
  for (const xx of [-0.91, 0.91])
    for (const zz of [-0.83, 0.83]) {
      box(water, green, xx, 1.16, zz, 0.15, 2.32, 0.15);
      box(water, m.brick, xx, 0.17, zz, 0.58, 0.34, 0.58);
      beam(water, green, [xx, 0.34, zz], [-xx, 2.17, zz], 0.085);
    }
  drum(water, green, 0, 2.98, 0, 1.54, 1.54);
  for (const y of [2.2, 2.34, 3.34, 3.73]) drum(water, m.copper, 0, y, 0, 1.57, 0.055);
  drum(water, m.iron, 0, 3.77, 0, 1.43, 0.1);
  pipe(water, 1.45, 1.36, 0.31, 0.118, 2.55);
  pipe(water, 2.22, 0.29, 0.31, 0.105, 1.63, true);
  for (const zz of [-0.24, 0.24]) box(water, cream, -1.58, 2.01, zz, 0.048, 3.67, 0.048);
  for (let i = 0; i < 10; i++) box(water, m.copper, -1.58, 0.38 + i * 0.34, 0, 0.065, 0.055, 0.53);
  pump = group(water);
  pump.position.set(2.95, 0.7, 0.25);
  moving.add(pump);
  const wheel = new T.Mesh(new T.TorusGeometry(0.48, 0.052, 8, 32), ceramic);
  pump.add(wheel);
  for (let j = 0; j < 3; j++) box(pump, green, 0, 0, 0, 0.9, 0.047, 0.056).rotation.z = (j * Math.PI) / 3;
  box(water, m.wornSteel, 2.95, 0.24, -0.15, 1.31, 0.46, 0.8);
  const rack = island('Glaziers rack', 1, 11, 0.18);
  for (const xx of [-1.62, 1.62]) {
    beam(rack, m.wood, [xx, 0, -0.83], [xx, 2.18, 0], 0.14);
    beam(rack, m.wood, [xx, 0, 0.83], [xx, 2.18, 0], 0.14);
  }
  box(rack, m.wood, 0, 2.15, 0, 3.8, 0.14, 0.14);
  for (let j = 0; j < 5; j++) {
    const side = j % 2 ? 1 : -1,
      z = side * (0.52 + 0.07 * Math.floor(j / 2)),
      xx = -0.68 + j * 0.28;
    const glass = box(rack, pane, xx, 1.01, z, 2.26, 1.79, 0.055);
    glass.rotation.x = -side * 0.28;
    beam(rack, green, [xx - 1.13, 0.15, z + side * 0.25], [xx - 1.13, 1.88, z - side * 0.25], 0.045);
  }
  const cold = island('Forcing frames', 3.4, 30.4, 0.15);
  for (let j = 0; j < 3; j++) {
    const xx = (j - 1) * 1.74;
    box(cold, m.brick, xx, 0.29, 0, 1.65, 0.58, 2.59);
    box(cold, m.soil, xx, 0.59, 0, 1.52, 0.06, 2.43);
    for (let k = 0; k < 4; k++)
      plant(cold, xx + ((k % 2) - 0.5) * 0.6, 0.6, (Math.floor(k / 2) - 0.5) * 0.85, k, 0.49);
    const roof = box(cold, pane, xx, 1.04, -0.19, 1.62, 0.05, 2.56);
    roof.rotation.x = 0.22;
    for (const side of [-1, 1])
      beam(cold, green, [xx + side * 0.81, 1.32, -1.45], [xx + side * 0.81, 0.76, 1.07], 0.057);
    box(cold, green, xx, 1.32, -1.45, 1.7, 0.075, 0.07);
  }
  // Bake the immobile fittings per island/material so both cameras can cull distant work independently.
  function batch(root: T.Group) {
    root.updateWorldMatrix(true, true);
    const inverse = root.matrixWorld.clone().invert();
    const bins = new Map<string, T.Mesh[]>();
    function collect(o: T.Object3D) {
      if (moving.has(o)) return;
      if (o instanceof T.Mesh) {
        const key = o.geometry.uuid + o.material.uuid;
        const bin = bins.get(key);
        if (bin) bin.push(o);
        else bins.set(key, [o]);
      } else o.children.forEach(collect);
    }
    root.children.forEach(collect);
    for (const items of bins.values()) {
      if (items.length < 2) continue;
      const mesh = new T.InstancedMesh(items[0].geometry, items[0].material, items.length);
      items.forEach((o, i) => {
        mesh.setMatrixAt(i, new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld));
        o.removeFromParent();
      });
      root.add(mesh);
    }
  }
  const cameraSolids = lots.map(meshBounds);
  lots.forEach((lot) => {
    batch(lot);
    lot.traverse((o) => o.layers.set(2));
  });
  let angle = 0;
  return {
    lots,
    cameraSolids,
    update(lit: number, dt: number) {
      for (const vent of vents)
        vent.part.rotation.x = T.MathUtils.damp(
          vent.part.rotation.x,
          lit & (1 << vent.edge) ? -0.24 : 0,
          2.2,
          dt,
        );
      for (const lamp of lamps) lamp.part.material = lit & (1 << lamp.edge) ? m.amber : m.blue;
      if (lit & (1 << 2)) angle = (angle + dt * 2.1) % (Math.PI * 2);
      pump.rotation.z = angle;
    },
  };
}
