import { splitPane, type GardenerId } from '../input/seats.ts';
import { workshopFittings } from './workshop-fittings.ts';
import { fieldTake, type FieldScene } from '../campaign/expeditions/field-scenes.ts';
import { followBoom, meshBounds, orbit } from './orbit.ts';
import type { Look } from '../input/look.ts';
import * as T from 'three';
import { kicked } from './lens.ts';
import { markerLayer } from './seat-marker.ts';
import { attachedVinePoint, drawerBody, archiveRoute, nextArchiveMark, drawerHeight, furniture, handle, root } from '../campaign/bridge/archive.ts';
import { archiveBackWall, archiveCabinet, archiveFanFrame, seedHouseFrame } from './archive-room.ts';
import { rackX } from '../campaign/bridge/seed-house.ts';
import { berth, hookX, loadingStop, shelves } from '../campaign/freight/loading-dock.ts';
import { expeditionActive } from '../campaign/rooftops/traversal.ts';
import { cracks } from '../campaign/shutter/glazing.ts';
import { type Passage } from '../campaign/workshop-state.ts';
import { districtView } from './district.ts';
import { neighborhood } from './neighborhood.ts';
import type { RoofModels as Models } from './roof-kit.ts';
import type { Surfaces } from './surfaces.ts';
import { copyRig, gait, type Gardener } from './actors.ts';
export function makePassageView(models: Models, surfaces: Surfaces, gardeners: Gardener[]) {
  const district = districtView(models, surfaces, gardeners);
  const world = new T.Scene(),
    origin = new T.Vector3();
  world.environment = surfaces.sky;
  world.environmentIntensity = 0.58;
  world.add(new T.HemisphereLight(0xc4d7e8, 0x594437, 1.8));
  const sun = new T.DirectionalLight(0xffd0a0, 2.1);
  sun.position.set(-4, 7, 4);
  world.add(sun);
  const weather = neighborhood(world, surfaces, false);
  const mat = (color: number, metalness = 0.15) =>
    new T.MeshStandardMaterial({ color, metalness, roughness: 0.62 });
  const steel = mat(0x334a57, 0.56),
    brass = mat(0xbc9768, 0.5),
    leaf = mat(0x608252),
    paper = mat(0xd2bf92);
  const wood = new T.MeshStandardMaterial({ ...surfaces.wood, color: 0xb1a79b });
  const water = mat(0x569798, 0.34),
    blue = mat(0x426671),
    clay = mat(0xac694e);
  const boxGeo = new T.BoxGeometry(),
    sphere = new T.SphereGeometry(1, 20, 14),
    rod = new T.CylinderGeometry(1, 1, 1, 12);
  function mesh(
    parent: T.Object3D,
    geo: T.BufferGeometry,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const body = new T.Mesh(geo, m);
    body.position.set(x, y, z);
    body.scale.set(w, h, d);
    parent.add(body);
    return body;
  }
  function box(
    parent: T.Object3D,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    return mesh(parent, boxGeo, m, x, y, z, w, h, d);
  }
  function prop(parent: T.Object3D, id: keyof Models, x: number, y: number, z: number, k = 1) {
    const o = models[id].clone(true);
    o.position.set(x, y, z);
    o.scale.multiplyScalar(k);
    parent.add(o);
    return o;
  }
  function tiled<S extends Record<string, T.Texture>>(surface: S, x: number, y: number) {
    return Object.fromEntries(
      Object.entries(surface).map(([key, texture]) => {
        const copy = texture.clone();
        copy.repeat.set(x, y);
        return [key, copy];
      }),
    ) as S;
  }
  function group(parent: T.Object3D) {
    const g = new T.Group();
    parent.add(g);
    return g;
  }
  const backdrops: T.Object3D[] = [];
  const workshopBooms = [followBoom(), followBoom()];
  const cameraFocus = new T.Vector3(),
    actorFocus = new T.Vector3();
  const rooms = { bridge: group(world), cart: group(world), shutter: group(world) };
  for (const [key, r] of Object.entries(rooms)) {
    box(r, wood, 0, -0.19, 0, 11.6, 0.36, 3.8);
    for (const x of [-5.4, 0, 5.4]) {
      box(r, steel, x, 2.46, -1.55, 0.13, 5, 0.16);
      const wall = prop(r, 'pane', x, 0, -1.85, 0.88);
      if (key !== 'bridge') backdrops.push(wall);
      prop(r, 'lantern', x, 4.45, -1.22, 0.84);
    }
    box(r, steel, 0, 4.95, -1.54, 11, 0.15, 0.17);
    prop(r, 'pipe', -3.25, 0, -1.21, 0.7);
    if (key !== 'cart') prop(r, 'branch', 4.6, 3.9, -1.48, 0.67);
  }
  const baseIron = new T.MeshStandardMaterial({
    ...surfaces.iron,
    color: 0x586263,
    metalness: 0.48,
    roughness: 0.67,
  });
  for (const room of Object.values(rooms)) {
    // Knee braces tie the machinery deck into the conservatory wall.
    box(room, baseIron, 0, -0.32, 1.69, 11.55, 0.17, 0.08);
    for (const x of [-4.9, -2.6, 0, 2.6, 4.9]) {
      box(room, wood, x, -0.85, 0.65, 0.25, 1.55, 0.32).rotation.x = 0.65;
      mesh(room, sphere, brass, x, -0.32, 1.75, 0.055, 0.055, 0.022);
    }
  }
  const archive = rooms.bridge;
  const drums = furniture(0).map((o) => {
    const assembly = group(archive);
    const drum = mesh(assembly, rod, steel, o.x, o.y, -0.32, o.r, 0.95, o.r);
    drum.rotation.x = Math.PI / 2;
    for (const offset of [-0.35, 0.35]) {
      const rim = mesh(assembly, rod, brass, o.x, o.y, -0.32 + offset, o.r + 0.025, 0.06, o.r + 0.025);
      rim.rotation.x = Math.PI / 2;
    }
    mesh(assembly, sphere, steel, o.x, o.y, 0.22, 0.13, 0.13, 0.07);
    return assembly;
  });
  box(archive, wood, root.x, 0.49, 0, 1, 0.93, 0.78);
  // The steel runner the bay drawer slides out on, inside the catalogue cabinet's open slot.
  const cabinet = box(archive, steel, handle.x + 0.26, handle.y - 0.42, -0.6, 0.92, 0.14, 1.0);
  const catalogue = archiveCabinet(archive, {
    carcass: new T.MeshStandardMaterial({ ...surfaces.wood, color: 0x8f7c69 }),
    front: new T.MeshStandardMaterial({ ...surfaces.wood, color: 0x6f5a48 }),
    hollow: mat(0x17191a, 0),
    brass,
    paper,
  });
  catalogue.setBay(handle.y);
  archiveBackWall(archive, {
    // The wall is 11.6 m long and 1.15 m high: tile the brick so each course keeps its proportions.
    brick: new T.MeshStandardMaterial({ ...tiled(surfaces.brick, 9, 1), color: 0xa08a7c }),
    sill: wood,
    bar: steel,
    glass: new T.MeshStandardMaterial({
      color: 0x9fc3c9,
      metalness: 0.1,
      roughness: 0.08,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    }),
  });
  const drawer = group(archive);
  box(drawer, wood, drawerBody.x, drawerBody.y, -0.05, drawerBody.width, drawerBody.height, 0.59);
  for (let i = 0; i < 7; i++)
    box(drawer, paper, 0.04 + i * 0.082, 0.04, -0.08, 0.055, 0.29, 0.34).rotation.z = -0.15;
  const loop = mesh(drawer, new T.TorusGeometry(0.15, 0.033, 8, 24), brass, 0, 0, 0.21, 1, 1, 1);
  const vine = new T.InstancedMesh(rod, leaf, 450);
  vine.frustumCulled = false;
  archive.add(vine);
  const buds = new T.InstancedMesh(sphere, leaf, 60);
  buds.frustumCulled = false;
  archive.add(buds);
  const tip = mesh(archive, sphere, brass, 0, 0, 0.24, 0.13, 0.09, 0.1);
  const guideInk = new T.MeshBasicMaterial({ color: 0xf3d594 });
  const guideDots = new T.InstancedMesh(sphere, guideInk, 48);
  guideDots.frustumCulled = false;
  archive.add(guideDots);
  const nextMark = mesh(archive, new T.TorusGeometry(0.19, 0.027, 8, 36), guideInk, 0, 0, 0.25, 1, 1, 1);
  let drawnBay = -1;
  const transform = new T.Object3D(),
    up = new T.Vector3(0, 1, 0),
    dir = new T.Vector3();
  const dock = rooms.cart;
  box(dock, steel, 0, 0.94, 0, 0.39, 1.88, 1.2);
  box(dock, brass, 0, 1.9, 0, 0.46, 0.07, 1.24);
  box(dock, steel, 0, 4.15, 0, 10, 0.16, 0.12);
  for (const x of [-4.9, 4.9]) box(dock, brass, x, 2.08, 0, 0.12, 4.16, 0.16);
  for (const shelf of shelves) box(dock, wood, shelf.x, shelf.y - 0.08, 0, 1.05, 0.16, 0.92);
  const wagon = prop(dock, 'cart', 0, 0, 0, 1.45);
  const hook = mesh(
    dock,
    new T.TorusGeometry(0.13, 0.033, 10, 20, Math.PI * 1.7),
    brass,
    0,
    0,
    0.13,
    1,
    1,
    1,
  );
  const line = mesh(dock, rod, steel, 0, 0, 0.12, 0.024, 1, 0.024);
  const carriage = box(dock, brass, 0, 4.13, 0, 0.49, 0.22, 0.36);
  const plate = box(dock, brass, 0, 0.85, 0.12, 0.8, 0.07, 0.65);
  const crates = shelves.map((_, i) => {
    const g = group(dock);
    box(g, wood, 0, 0.2, 0, 0.54, 0.39, 0.46);
    box(g, i === 1 ? clay : blue, 0, 0.2, 0.01, 0.11, 0.42, 0.49);
    mesh(g, new T.TorusGeometry(0.085, 0.022, 8, 20), brass, 0, 0.44, 0, 1, 1, 1);
    return g;
  });
  const engine = rooms.shutter,
    tanks = [-2.9, 2.9];
  const fluid = tanks.map((x) => {
    box(engine, steel, x, 0.28, 0, 1.48, 0.18, 0.97);
    box(engine, blue, x, 1.51, -0.43, 1.45, 2.55, 0.1);
    for (const sign of [-1, 1]) box(engine, brass, x + sign * 0.7, 1.5, 0, 0.065, 2.55, 0.92);
    for (let i = 0; i < 6; i++) box(engine, brass, x + 0.57, 0.37 + i * 0.44, 0.47, 0.22, 0.025, 0.03);
    box(engine, brass, x, 2.82, 0, 1.45, 0.11, 0.96);
    return box(engine, water, x, 0.36, 0, 1.33, 1, 0.81);
  });
  const sash = group(engine);
  for (let i = 0; i < 8; i++) box(sash, wood, 0, i * 0.26, 0, 3.4, 0.21, 0.17);
  const completed = Array.from({ length: 3 }, (_, i) =>
    box(engine, brass, -1.1 + i * 1.1, 4.3, -0.5, 0.84, 0.16, 0.21),
  );
  const delivered = Array.from({ length: 3 }, (_, i) =>
    box(dock, wood, 2 + i * 0.85, 0.34, -1.04, 0.77, 0.66, 0.51),
  );
  const recovered = Array.from({ length: 4 }, (_, i) =>
    box(archive, paper, -3.92 + i * 0.32, 1.05, -0.25, 0.13, 0.3, 0.28),
  );
  const valve = group(engine);
  valve.position.set(0, 3.6, 0.47);
  box(valve, brass, 0, 0.31, 0, 0.15, 0.66, 0.12);
  const rotor = group(engine);
  rotor.position.set(-4.3, 1.3, 0.18);
  for (let i = 0; i < 4; i++) box(rotor, blue, 0, 0, 0, 0.12, 1.18, 0.18).rotation.z = (i * Math.PI) / 4;
  const spouts = tanks.map((x) => {
    box(engine, steel, x / 2, 3.61, 0.15, Math.abs(x), 0.14, 0.15);
    box(engine, steel, x, 3.4, 0.15, 0.16, 0.49, 0.16);
    return box(engine, water, x, 2.7, 0.15, 0.085, 1, 0.085);
  });
  const gauge = group(engine);
  gauge.position.set(-4.32, 2.68, 0.25);
  const face = mesh(gauge, rod, paper, 0, 0, 0, 0.48, 0.08, 0.48);
  face.rotation.x = Math.PI / 2;
  for (let i = 0; i <= 10; i++) {
    const angle = -1.32 + i * 0.264;
    box(
      gauge,
      i > 8 ? clay : steel,
      Math.sin(angle) * 0.37,
      Math.cos(angle) * 0.37,
      0.06,
      0.033,
      0.095,
      0.025,
    ).rotation.z = -angle;
  }
  const needle = group(gauge);
  box(needle, steel, 0, 0.17, 0.09, 0.032, 0.35, 0.02);
  const overflow = mesh(engine, rod, water, -4, 0.76, 0.27, 0.06, 1.45, 0.06);
  const latch = box(engine, brass, 1.55, 0.65, 0.39, 0.72, 0.11, 0.16);
  const endings = { bridge: group(world), cart: group(world), shutter: group(world) };
  for (const g of Object.values(endings)) {
    box(g, wood, 0, -0.24, 0, 12, 0.48, 3.7);
    for (const x of [-5, 5]) {
      const wall = prop(g, 'pane', x, 0, -1.55);
      if (g !== endings.bridge) backdrops.push(wall);
      prop(g, 'lantern', x, 3.63, -1.12);
    }
  }
  const sorter = endings.bridge;
  const hopper = mesh(sorter, new T.CylinderGeometry(0.55, 0.14, 0.65, 8), brass, 0, 3.67, 0, 1, 1, 1);
  for (const x of [-3.4, 3.4]) {
    box(sorter, steel, x, 1.96, -0.6, 0.14, 3.92, 0.18);
    box(sorter, brass, x * 0.9, 3.55, -0.6, 0.1, 0.98, 0.1).rotation.z = x < 0 ? -0.73 : 0.73;
  }
  box(sorter, steel, 0, 3.91, -0.6, 7.16, 0.16, 0.19);
  const chuteRail = box(sorter, brass, 0, 3.89, -0.26, 0.17, 0.12, 0.68);
  const pea = mesh(sorter, sphere, clay, 0, 0, 0.21, 0.15, 0.12, 0.1),
    husk = mesh(sorter, sphere, paper, 0, 0, 0.21, 0.2, 0.047, 0.074);
  const sorterBoxes: T.Group[] = [];
  for (const x of [-2.65, 0, 2.65]) {
    const bin = group(sorter);
    sorterBoxes.push(bin);
    box(bin, wood, x, 0.18, 0, 1.25, 0.26, 0.89);
    for (const sign of [-1, 1]) box(bin, brass, x + 0.61 * sign, 0.53, 0, 0.055, 0.65, 0.89);
    box(bin, x ? paper : clay, x, 0.42, 0.43, 1.23, 0.32, 0.053);
  }
  const blower = prop(sorter, 'blower', -2.6, 1.64, 0, 1.8);
  const blades = blower.getObjectByName('fanRotor');
  const bench = group(world);
  const benchDeck = box(bench, wood, 0, 0.08, 0, 11.4, 0.23, 3.55);
  for (const x of rackX) {
    box(bench, steel, x, 0.31, 0, 2.05, 0.36, 1.24);
    box(bench, brass, x, 1.28, -0.47, 0.075, 1.82, 0.08);
    prop(bench, 'pane', x, 0, -1.5, 0.7);
  }
  prop(bench, 'lantern', rackX[2], 2.23, -0.48, 0.88);
  box(bench, brass, 0, 2.25, -0.62, 7.4, 0.05, 0.12);
  box(bench, steel, 0, 3.87, 0, 8.8, 0.12, 0.19);
  const forkBlock = box(bench, brass, 0, 3.8, 0, 0.43, 0.19, 0.29);
  const fork = group(bench);
  box(fork, blue, 0, 0.05, 0, 0.3, 0.18, 0.55);
  for (const x of [-0.22, 0.22]) box(fork, brass, x, -0.025, 0.22, 0.08, 0.075, 0.78);
  const forkCable = box(bench, steel, 0, 0, 0, 0.034, 1, 0.034);
  const sieveColors = [paper, blue, clay, leaf];
  const sieves = sieveColors.map((m, i) => {
    const g = group(bench),
      w = 0.67 + i * 0.36;
    box(g, m, 0, 0, 0, w, 0.17, 0.79);
    for (const z of [-0.42, 0.42]) box(g, brass, 0, 0.09, z, w + 0.08, 0.1, 0.055);
    for (const x of [-w / 2, w / 2]) box(g, brass, x, 0.09, 0, 0.055, 0.1, 0.89);
    return g;
  });
  const stopMarker = box(dock, brass, 0, 0.035, 0.4, 0.37, 0.04, 1.3);
  const incline = endings.cart,
    track = group(incline),
    chassis = group(incline);
  chassis.rotation.order = 'YXZ';
  prop(chassis, 'cart', 0, 0, 0, 1.55);
  const sleepers = Array.from({ length: 20 }, () => box(track, wood, 0, -0.035, 0, 0.15, 0.1, 1.45));
  const rails = Array.from({ length: 40 }, () => box(track, steel, 0, 0.07, 0, 0.89, 0.09, 0.075));
  const mileage = Array.from({ length: 5 }, () => {
    const post = group(incline);
    box(post, wood, 0, 0.55, 0, 0.1, 1.1, 0.1);
    box(post, brass, 0, 0.96, 0, 0.38, 0.2, 0.13);
    return post;
  });
  const station = group(incline);
  box(station, wood, 0, 0.3, -0.79, 3.5, 0.6, 0.8);
  prop(station, 'lantern', 0, 1.5, -0.79);
  const stack = group(chassis);
  for (let i = 0; i < 3; i++) box(stack, wood, (i - 1) * 0.5, 0.21, 0, 0.44, 0.4, 0.49);
  const brakeMat = mat(0x766253);
  box(chassis, brakeMat, 0.67, 0.23, 0.43, 0.42, 0.22, 0.16);
  const glazingRoom = endings.shutter;
  const glassMat = new T.MeshPhysicalMaterial({
    color: 0x5a919e,
    transparent: true,
    opacity: 0.54,
    roughness: 0.31,
    depthWrite: false,
  });
  const glazingPanel = box(glazingRoom, glassMat, 0, 2, -0.2, 7, 3.8, 0.06);
  for (const x of [-3.5, 3.5]) box(glazingRoom, brass, x, 2, -0.13, 0.12, 3.98, 0.13);
  for (const y of [0.06, 3.95]) box(glazingRoom, brass, 0, y, -0.13, 7.1, 0.13, 0.13);
  const seams = cracks.map((path) =>
    path.slice(1).map((q, i) => {
      const p = path[i],
        dx = q[0] - p[0],
        dy = q[1] - p[1],
        length = Math.hypot(dx, dy),
        rotation = -Math.atan2(dx, dy);
      const cut = box(glazingRoom, steel, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0, 0.078, length, 0.04);
      cut.rotation.z = rotation;
      const resin = box(glazingRoom, brass, 0, 0, 0.05, 0.057, length, 0.046);
      resin.rotation.z = rotation;
      return { p, dx, dy, length, resin };
    }),
  );
  const nozzle = mesh(glazingRoom, new T.ConeGeometry(0.14, 0.39, 12), blue, 0, 0, 0, 1, 1, 1);
  nozzle.rotation.x = -Math.PI / 2;
  const bead = mesh(glazingRoom, sphere, brass, 0, 0, 0.12, 0.095, 0.095, 0.07);
  const fittings = workshopFittings(
    { dock, engine, incline, chassis, glazing: glazingRoom },
    { iron: baseIron, brass, wood, blue, paper, clay },
  );
  const backdropBounds = backdrops.map((part) => ({ room: part.parent, solid: meshBounds(part) }));
  const operators = gardeners.map((g) => copyRig(g, world));
  const [seed, fan] = operators.map((o) => o.rig);
  operators.forEach((o, i) => {
    o.rig.scale.setScalar(i ? 1 : 0.88);
  });
  const operatorX = [NaN, NaN];
  let previousStation = '';
  const cam = new T.PerspectiveCamera(39, 1, 0.06, 95);
  function draw(
    s: Passage,
    renderer: T.WebGLRenderer,
    width: number,
    height: number,
    dt: number,
    shot?: { entry: boolean; t: number; sequence?: FieldScene; time?: number },
    views?: Look[],
    actions: readonly boolean[] = [false, false],
    leftGardener: GardenerId = 0,
  ) {
    if (shot?.sequence !== 'drawers' && (shot?.sequence || expeditionActive(s.district, s.finale))) {
      district.draw(
        s.chapter,
        s.district,
        renderer,
        width,
        height,
        dt,
        !!shot,
        views,
        shot?.sequence,
        shot?.time,
        leftGardener,
      );
      return;
    }
    district.hide();
    for (const [id, g] of Object.entries(rooms)) g.visible = !s.finale && id === s.chapter;
    for (const [id, g] of Object.entries(endings)) g.visible = s.finale && id === s.chapter;
    bench.visible = s.chapter === 'bridge' && s.finale && s.sorting.round === 3;
    if (bench.visible) sorter.visible = false;
    const t = s.time + (shot ? shot.t * 4.8 : 0);
    weather(t, origin, 0, s.chapter === 'shutter' && s.latched, dt);
    const progress = s.chapter === 'bridge' ? recovered : s.chapter === 'cart' ? delivered : completed;
    progress.forEach((o, i) => (o.visible = i < s.checkpoint));
    let focusX = 0,
      focusY = 1.8;
    const operatorParent = s.chapter === 'cart' && s.finale ? chassis : world;
    for (const op of operators) if (op.rig.parent !== operatorParent) operatorParent.add(op.rig);
    seed.position.set(-4.55, 0, 0.94);
    fan.position.set(4.54, 0, 0.94);
    if (s.finale && s.chapter === 'bridge') fan.position.x = 3.92;
    if (s.finale) {
      if (s.chapter === 'bridge' && bench.visible) {
        const p = s.packing;
        fork.position.set(p.x, p.height, 0.17);
        forkBlock.position.x = p.x;
        forkCable.position.set(p.x, (p.height + 3.8) / 2, 0.17);
        forkCable.scale.y = 3.8 - p.height;
        p.racks.forEach((rack, i) =>
          rack.forEach((size, j) => sieves[size - 1].position.set(rackX[i], 0.63 + j * 0.3, 0.21)),
        );
        if (p.carrying) sieves[p.carrying - 1].position.set(p.x, p.height - 0.09, 0.25);
        seed.position.x = p.x;
        seed.position.y = fan.position.y = benchDeck.position.y + benchDeck.scale.y / 2;
        focusX = p.x;
        focusY = p.height;
      } else if (s.chapter === 'bridge') {
        const w = s.sorting;
        sorterBoxes[0].visible = w.round === 1;
        sorterBoxes[2].visible = w.round !== 1;
        blower.position.x = w.round === 1 ? 3.75 : -3.75;
        blower.rotation.y = w.round === 1 ? -1.55 : 1.55;
        chuteRail.position.x = s.sorting.chute;
        hopper.position.x = w.chute;
        seed.position.x = w.chute;
        pea.visible = husk.visible = w.flight;
        pea.position.set(w.kernel, 3.3 - w.fall * 2.76, 0.21);
        husk.position.set(w.chaff, 3.36 - w.fall * 2.76, 0.24);
        husk.rotation.z = w.fall * 5;
        if (blades) blades.rotation.z += dt * w.wind * 22;
        blower.rotation.z = w.wind * 0.12;
        focusX = w.flight ? w.kernel : w.chute;
      } else if (s.chapter === 'cart') {
        const r = s.run;
        station.position.x = 78 - r.distance;
        const bed = (x: number) => (Math.sin((r.distance + x) * 0.115) - Math.sin(r.distance * 0.115)) * 2.7;
        sleepers.forEach((tie, i) => {
          const x = (i - 9) * 0.86 - (r.distance % 0.86),
            z = bed(x),
            angle = -Math.atan2(bed(x + 0.86) - z, 0.86);
          tie.position.set(x, -0.035, z);
          tie.rotation.y = angle;
          for (const side of [0, 1]) {
            const rail = rails[i * 2 + side];
            rail.position.set(x + 0.43, 0.075, (z + bed(x + 0.86)) * 0.5 + (side ? 0.39 : -0.39));
            rail.rotation.y = angle;
            rail.scale.x = Math.hypot(0.86, bed(x + 0.86) - z) + 0.013;
          }
        });
        mileage.forEach((pole, i) => {
          const x = (i - 1) * 4 - (r.distance % 4);
          pole.position.set(x, 0, bed(x) - 1.24);
        });
        stack.position.set(0, 0.78, 0.02 + r.weight * 0.28);
        stack.rotation.x = (r.weight + Math.sin(r.distance * 0.115) * 0.86) * r.speed * 0.08;
        chassis.rotation.y = -Math.atan2(bed(0.75) - bed(-0.75), 1.5);
        chassis.rotation.x = stack.rotation.x * 0.38;
        fan.position.set(0.61, 0.55, 0.89);
        seed.position.set(-0.57, 0.55, 0.83 + s.run.weight * 0.13);
        brakeMat.color.setRGB(0.16 + r.heat * 0.81, 0.13 + r.heat * 0.13, 0.1);
        focusY = 1.04;
      } else {
        const g = s.glass;
        for (let k = 0; k < seams.length; k++)
          seams[k].forEach((e, i) => {
            const f =
              k < g.pane || (k === g.pane && i < g.segment)
                ? 1
                : k === g.pane && i === g.segment
                  ? g.bead
                  : 0;
            e.resin.visible = f > 0;
            e.resin.scale.y = e.length * f;
            e.resin.position.set(e.p[0] + (e.dx * f) / 2, e.p[1] + (e.dy * f) / 2, 0.055);
            if (k === g.pane && i === g.segment)
              bead.position.set(e.p[0] + e.dx * f, e.p[1] + e.dy * f, 0.12);
          });
        seed.position.x = g.x - 0.38;
        fan.position.set(3.75, 0, 0.98);
        nozzle.position.set(g.x, g.y, 0.28);
        bead.visible = !s.won;
        focusX = g.x;
        focusY = g.y;
      }
    } else if (s.chapter === 'bridge') {
      const obstacles = furniture(s.checkpoint);
      const p = attachedVinePoint(s, s.points.length - 1, obstacles);
      drums.forEach((d, i) =>
        d.position.set(obstacles[i].x - furniture(0)[i].x, obstacles[i].y - furniture(0)[i].y, 0),
      );
      const route = archiveRoute(s.checkpoint);
      if (drawnBay !== s.checkpoint) {
        drawnBay = s.checkpoint;
        let from = root, count = 0;
        const stamp = new T.Matrix4().makeScale(0.034, 0.034, 0.023);
        for (const to of route) {
          const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 0.24);
          for (let n = 1; n <= steps; n++) {
            stamp.setPosition(T.MathUtils.lerp(from.x, to.x, n / steps), T.MathUtils.lerp(from.y, to.y, n / steps), 0.22);
            guideDots.setMatrixAt(count++, stamp);
          }
          from = to;
        }
        guideDots.count = count;
        guideDots.instanceMatrix.needsUpdate = true;
      }
      guideDots.visible = nextMark.visible = !s.hooked;
      const target = route[nextArchiveMark(s.checkpoint, p.x)];
      nextMark.position.set(target.x, target.y, 0.25);
      nextMark.scale.setScalar(1 + 0.07 * Math.sin(t * 3.1));
      cabinet.position.y = drawerHeight(s.checkpoint) - 0.42;
      catalogue.setBay(drawerHeight(s.checkpoint));
      vine.count = s.points.length - 1;
      buds.count = 0;
      let a = s.points[0];
      for (let i = 1; i < s.points.length; i++) {
        const b = attachedVinePoint(s, i, obstacles);
        dir.set(b.x - a.x, b.y - a.y, 0);
        transform.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, 0.22);
        transform.scale.set(0.068, dir.length() + 0.013, 0.068);
        transform.quaternion.setFromUnitVectors(up, dir.normalize());
        transform.updateMatrix();
        vine.setMatrixAt(i - 1, transform.matrix);
        if (i % 8 === 0) {
          transform.position.y += 0.09;
          transform.rotation.z = i % 16 ? 0.67 : -0.67;
          transform.scale.set(0.065, 0.17, 0.038);
          transform.updateMatrix();
          buds.setMatrixAt(buds.count++, transform.matrix);
        }
        a = b;
      }
      vine.instanceMatrix.needsUpdate = buds.instanceMatrix.needsUpdate = true;
      tip.position.set(p.x, p.y, 0.22);
      tip.rotation.z = s.hooked && s.points.length > 1 ? Math.atan2(dir.y, dir.x) : s.angle;
      drawer.position.set(
        s.hooked ? p.x : handle.x,
        s.hooked ? p.y : drawerHeight(s.checkpoint),
        0,
      );
      loop.rotation.z = s.hooked ? 0.28 : 0;
      focusX = p.x;
      focusY = p.y;
    } else if (s.chapter === 'cart') {
      const x = hookX(s);
      hook.position.set(x, s.height, 0.12);
      carriage.position.x = s.trolley;
      seed.position.x = s.trolley;
      line.position.set((x + s.trolley) / 2, (s.height + 4.07) / 2, 0.12);
      line.scale.y = Math.hypot(x - s.trolley, 4.07 - s.height);
      line.rotation.z = Math.atan2(x - s.trolley, 4.07 - s.height);
      stopMarker.position.x = loadingStop(s);
      stopMarker.visible = s.loaded < 3;
      wagon.position.x = s.cart;
      plate.position.x = s.loaded === 3 ? (s.checkpoint % 2 === 0 ? 1.05 : 4.1) : berth(s);
      plate.position.y = s.loaded === 3 ? 0.08 : 0.85;
      plate.visible = !s.won;
      fan.position.set(s.cart + 0.58, 0.5, 0.84);
      focusX = x;
      focusY = s.height;
      crates.forEach((c, i) => {
        const shelf = shelves[i];
        if (i < s.loaded) c.position.set(s.cart + [-0.62, 0, 0.62][i], 0.82, 0.1);
        else if (i === s.loaded && s.held) c.position.set(x, s.height - 0.42, 0.12);
        else if (i === s.loaded && s.drop > 0) {
          const f = (0.95 - s.drop) / 0.95;
          c.position.set(
            T.MathUtils.lerp(s.dropX, shelf.x, f),
            T.MathUtils.lerp(s.dropY - 0.42, shelf.y, f) - 0.65 * Math.sin(Math.PI * f),
            0.12,
          );
        } else c.position.set(shelf.x, shelf.y, 0.12);
      });
    } else {
      seed.position.set(-0.12 + s.valve * 0.63, 0, 1.05);
      fan.position.set(-4.24, 0, 1.05);
      const levels = [s.left, s.right];
      fluid.forEach((w, i) => {
        w.scale.y = 0.025 + levels[i] * 2.42;
        w.position.y = 0.37 + w.scale.y / 2;
        spouts[i].visible = s.flow > 0.015 && (i ? s.valve > 0.32 : s.valve < -0.32);
        spouts[i].position.y = (3.15 + 0.37 + w.scale.y) / 2;
        spouts[i].scale.y = 3.15 - 0.37 - w.scale.y;
        spouts[i].scale.x = 0.05 + s.flow * 0.11;
      });
      sash.position.set(0, 2.35 - (s.left + s.right) * 0.94 - s.closing * 0.43, -0.21);
      sash.rotation.z = (s.left - s.right) * 0.56;
      valve.rotation.z = -s.valve * 1.16;
      needle.rotation.z = 1.32 - s.pressure * 2.64;
      overflow.visible = s.vent > 0;
      rotor.rotation.z += dt * s.pressure * 13;
      latch.rotation.z = s.latched ? 0 : 1.11;
      focusX = -0.2;
      focusY = 2;
    }
    seed.rotation.y = s.chapter === 'bridge' ? 0.94 : Math.PI + 0.25;
    fan.rotation.y = s.chapter === 'bridge' ? -0.98 : Math.PI - 0.31;
    const strain = s.chapter === 'cart' && s.finale ? s.run.weight * 0.18 : 0;
    const effort =
      s.chapter === 'bridge'
        ? s.finale
          ? s.sorting.wind
          : s.drawerLift
        : s.chapter === 'cart'
          ? s.velocity * 0.14
          : s.pressure;
    seed.rotation.z = s.chapter === 'cart' ? 0 : 0.022 * Math.sin(t * 2.7);
    fan.rotation.z = s.chapter === 'cart' ? 0 : 0.022 * Math.sin(t * 2.3) - effort * 0.13;
    const stationId = s.chapter + String(s.finale) + String(bench.visible);
    operators.forEach((op, i) => {
      const wanted = op.rig.position.x,
        previous = operatorX[i];
      const riding = s.chapter === 'cart' && (s.finale || i === 1);
      const x =
        Number.isFinite(previous) && previousStation === stationId && !riding
          ? T.MathUtils.damp(previous, wanted, 15, dt)
          : wanted;
      const vx = previousStation === stationId && !riding ? (x - previous) / Math.max(dt, 0.001) : 0;
      operatorX[i] = x;
      op.rig.position.x = x;
      gait(op, Number.isFinite(vx) ? vx : 0, 0, actions[i], dt);
      op.prop.visible = s.chapter === 'bridge';
      if (Math.abs(vx) > 0.12) op.rig.rotation.y = (Math.sign(vx) * Math.PI) / 2;
      op.body.position.y = 0.027 * Math.abs(Math.sin(op.phase.value)) * op.stride.value;
      op.body.rotation.x = -0.08 * op.tool.value;
      op.body.rotation.z = s.chapter === 'cart' ? (i ? -effort * 0.13 : strain) : 0;
      op.shadow.visible = !riding;
      op.shadow.position.set(x, (bench.visible ? op.rig.position.y : 0) + 0.014, op.rig.position.z);
    });
    previousStation = stationId;
    fittings(s, dt);
    const activeWorkshop = s.finale ? endings[s.chapter] : rooms[s.chapter];
    const solids = backdropBounds.filter(({ room }) => room === activeWorkshop).map(({ solid }) => solid);
    if (s.chapter === 'cart' && !shot) {
      if (s.finale) solids.push(meshBounds(station));
      else solids.push(meshBounds(wagon), ...crates.map(meshBounds));
    }
    if (s.chapter === 'shutter' && !shot) {
      if (s.finale) solids.push(meshBounds(glazingPanel));
      else solids.push(meshBounds(sash), ...fluid.map(meshBounds));
    }
    const panes = shot ? 1 : 2;
    for (let i = 0; i < panes; i++) {
      const { x: start, width: w } = splitPane(width, i, leftGardener, !!shot);
      cam.aspect = w / height;
      const close = !shot && i === 0;
      let cx = close ? focusX * 0.65 : 0,
        cy = close ? focusY * 0.78 + 0.43 : 2;
      let span = close ? 7 : 11.5;
      if (!shot && s.chapter === 'bridge') {
        if (!s.finale) {
          if (i === 1) {
            const frame = archiveFanFrame(focusX, focusY, fan.position.x, cam.aspect);
            cx = frame.x;
            cy = frame.y;
            span = frame.span;
          } else {
            cx = focusX - 0.4;
            cy = focusY + 0.26;
            span = 5.2;
          }
        } else {
          const frame = seedHouseFrame(s, i, operators[i].rig.position.x, cam.aspect);
          cx = frame.x;
          cy = frame.y;
          span = frame.span;
        }
      }
      if (!shot && s.chapter === 'cart') {
        cx = s.finale ? (i === 0 ? -0.35 : 0.38) : i === 0 ? focusX * 0.8 + seed.position.x * 0.2 : s.cart;
        cy = s.finale ? 1.2 : i === 0 ? Math.max(1.35, focusY * 0.6 + 0.62) : 1.35;
        span = s.finale ? (i ? 5.8 : 6.4) : i ? 6.9 : 6.3;
      }
      if (!shot && s.chapter === 'shutter') {
        cx = s.finale ? (i ? 2.12 : focusX) : i ? -3.53 : -0.05;
        cy = s.finale ? (i ? 1.87 : focusY * 0.72 + 0.38) : i ? 1.74 : 2.04;
        span = s.finale ? (i ? 6.9 : 5.4) : i ? 4.9 : 8;
      }
      const dist = Math.max(4.8, span / (2 * Math.tan((39 * Math.PI) / 360) * cam.aspect));
      cam.position.set(cx + (shot ? 1.6 * (1 - shot.t) : close ? -0.45 : 0.45), cy + 1.16, dist);
      const view = shot ? undefined : views?.[i];
      cameraFocus.set(cx, cy, 0);
      if (!shot && (s.chapter !== 'bridge' || s.finale)) {
        const orbitAmount = view ? T.MathUtils.smoothstep(Math.abs(view.yaw) + Math.abs(view.pitch), 0, 0.85) : 0;
        operators[i].rig.getWorldPosition(actorFocus);
        actorFocus.y += 0.76;
        cameraFocus.lerp(actorFocus, orbitAmount);
      }
      orbit(cam, cameraFocus.x, cameraFocus.y, cameraFocus.z, view);
      if (!shot && s.chapter !== 'bridge') {
        // The hoist sight can be inside its crate. Measure clearance from the operator.
        workshopBooms[i](cam, actorFocus, solids, dt);
        cam.lookAt(cameraFocus);
      }
      if (shot?.sequence === 'drawers') {
        const { shot: take, t } = fieldTake('drawers', shot.time ?? 0);
        cam.position.fromArray(take.from).lerp(dir.fromArray(take.to), t * t * (3 - 2 * t));
        cam.lookAt(...take.aim);
      }
      // Each pane marks only its own gardener, and a scripted shot marks neither.
      cam.layers.disable(markerLayer(1 - i));
      if (shot) cam.layers.disable(markerLayer(i));
      else cam.layers.enable(markerLayer(i));
      cam.fov = kicked(39);
      cam.updateProjectionMatrix();
      renderer.setViewport(start, 0, w, height);
      renderer.setScissor(start, 0, w, height);
      renderer.render(world, cam);
    }
  }
  return { draw };
}
