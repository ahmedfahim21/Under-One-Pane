import { nurseryPlanting, plantDrifts } from './field-planting.ts';
import { plantBed } from './garden.ts';
import { donorPlant, fieldCard } from './donor-flowers.ts';
import { mothWingbeat, silkWings } from './silk-moth.ts';
import { gardenPost } from './garden-post.ts';
import { divingBell } from './diving-bell.ts';
import { answeringBell, type FieldScene } from '../campaign/expeditions/field-scenes.ts';
import { copyRig, gait, type Gardener } from './actors.ts';
import { cisternWall, intakeWorks } from './underwater.ts';
import * as T from 'three';
import { meshBounds } from './orbit.ts';
import type { Fieldwork } from '../campaign/expeditions/fieldwork.ts';
import {
  flowerPosition,
  genotype,
  species,
  pressPerch,
  perchTop,
} from '../campaign/expeditions/pollinator.ts';
import { inspectionYard } from './inspection-yard.ts';
import type { District } from '../campaign/rooftops/work-orders.ts';
import type { RoofKit, RoofModels } from './roof-kit.ts';

export function fieldworkView(world: T.Scene, kit: RoofKit, models: RoofModels, gardeners: Gardener[]) {
  const { mats: m, box, oval, drum, group, label, letter } = kit;
  const rooms = { bridge: group(world), cart: group(world), shutter: group(world) };
  function caption(p: T.Object3D, text: string, x: number, y: number, z: number, w = 6) {
    const sprite = label(p);
    letter(sprite, text);
    sprite.scale.set(w, w * 0.26, 1);
    sprite.position.set(x, y, z);
    return sprite;
  }
  function install(
    parent: T.Object3D,
    model: T.Object3D,
    x: number,
    y: number,
    z: number,
    scale: number,
    yaw = 0,
  ) {
    const prop = model.clone(true);
    prop.position.set(x, y, z);
    prop.rotation.y = yaw;
    prop.scale.multiplyScalar(scale);
    parent.add(prop);
    return prop;
  }
  const grove = rooms.bridge;
  const deck = new T.BoxGeometry(68, 1.45, 65),
    uv = deck.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, uv.getX(i) * 14, uv.getY(i) * (Math.floor(i / 4) === 2 ? 15 : 2));
  const floor = new T.Mesh(deck, m.nurseryLoam);
  const nurseryWind = plantDrifts(grove, nurseryPlanting(), false);
  floor.position.y = -1.26;
  grove.add(floor);
  const gardenMail = gardenPost(grove, kit, models);
  for (const side of [-1, 1]) {
    for (let j = -3; j <= 3; j++) {
      const x = j * 9.25;
      box(grove, m.iron, x, 2.04, side * 31, 0.16, 5.12, 0.16);
      const pane = models.pane.clone(true);
      pane.position.set(x, -0.54, side * 31);
      pane.scale.multiplyScalar(2.1);
      grove.add(pane);
      if (j % 2 === 0) {
        const lamp = models.lantern.clone(true);
        lamp.position.set(x, 4.45, side * 31);
        grove.add(lamp);
      }
    }
    box(grove, m.copper, 0, 4.55, side * 31, 62, 0.12, 0.14);
  }
  // A masonry sill and leaded panes finish the garden edge against the rooftops below.
  const glass = new T.MeshPhysicalMaterial({
    color: 0xa0bbb0, roughness: .30, metalness: .15, transparent: true, opacity: .23, depthWrite: false,
  });
  for (let side = 0; side < 4; side++) {
    const wall = group(grove);
    const angle = side * Math.PI / 2, length = side % 2 ? 62 : 65;
    const radius = side % 2 ? 32.5 : 31;
    wall.rotation.y = angle;
    wall.position.set(Math.sin(angle) * radius, -.54, Math.cos(angle) * radius);
    box(wall, m.brick, 0, .46, 0, length, .92, .43);
    box(wall, m.landingSlate, 0, .97, 0, length + .26, .16, .58);
    box(wall, glass, 0, 2.05, 0, length, 2.12, .045);
    for (const h of [1.14, 2.07, 3.16]) box(wall, m.dark, 0, h, 0, length, .075, .091);
    const mullions = new T.InstancedMesh(new T.BoxGeometry(.062, 2.24, .11), m.dark, 26);
    const matrix = new T.Matrix4();
    for (let j = 0; j < 26; j++) mullions.setMatrixAt(j, matrix.makeTranslation((j / 25 - .5) * length, 2.06, 0));
    wall.add(mullions);
  }
  // Beds, brick paths and espalier frames keep the moth garden readable from overhead.
  const soil = m.nurseryLoam;
  for (const f of species) {
    const bed = group(grove);
    bed.position.set(f.x, -0.45, f.z);
    bed.rotation.y = Math.atan2(f.x, f.z);
    box(bed, m.brick, 0, -0.16, 0, 9, 0.72, 11);
    box(bed, soil, 0, 0.23, 0, 8.45, 0.12, 10.45);
    // Young divisions in the propagation rows echo the mature donor at the landing.
    for (let j = 0; j < 5; j++) {
      const shoot = donorPlant(species.indexOf(f));
      shoot.rotation.y = j * 2.4 + f.mask;
      shoot.scale.setScalar(.32 + .07 * ((j + f.mask) % 4));
      shoot.position.set((j % 2 ? 1 : -1) * (2.35 + j * .16), .3, -3.8 + j * 1.76);
      bed.add(shoot);
    }
    for (let j = 0; j < 3; j++) {
      box(bed, m.copper, (j - 1) * 3.55, 1.15, -4.9, 0.12, 2.1, 0.12);
      box(bed, m.iron, 0, j * 0.59 + 0.52, -4.9, 8.1, 0.065, 0.065);
    }
    const length = Math.hypot(f.x, f.z) - 5.3;
    const path = box(grove, m.landingSlate, f.x * 0.44, -0.46, f.z * 0.44, 1.85, 0.22, length);
    path.rotation.y = bed.rotation.y;
    const pathFrame = group(grove);
    pathFrame.position.copy(path.position);
    pathFrame.rotation.y = bed.rotation.y;
    for (const side of [-1, 1]) {
      box(pathFrame, m.brick, side * 1.14, .04, 0, .46, .16, length);
      box(pathFrame, m.water, side * 1.14, .135, 0, .27, .018, length);
    }
  }
  const understory = plantBed(321, 4.3, false);
  for (const [i, f] of species.entries()) {
    for (const side of [-1, 1]) {
      const border = understory.clone();
      border.position.set(f.x + side * 2.86, -0.07, f.z);
      border.rotation.y = i * 0.31 + Math.PI / 2;
      border.scale.set(0.94, 0.74, 1.08);
      grove.add(border);
    }
    for (let j = 0; j < 3; j++) {
      const plant = donorPlant(i),
        a = j * 2.39 + i;
      plant.position.set(f.x + Math.sin(a) * 2.2, -0.08, f.z + Math.cos(a) * 2.38);
      plant.rotation.y = a;
      plant.scale.setScalar(0.64 + j * 0.12);
      grove.add(plant);
    }
  }
  drum(grove, m.wood, 0, 0.1, 0, 2.2, 0.52);
  drum(grove, m.wood, pressPerch.x, perchTop(-1) - 0.075, pressPerch.z, 1.03, 0.15);
  const pressSign = caption(grove, 'Seed press', 0, 2.5, 0, 6);
  pressSign.layers.set(1);
  const foliage = Array.from({ length: 18 }, (_, i) => {
    const angle = i * 2.39996,
      radius = 10 + ((i * 17) % 19);
    const border = understory.clone();
    border.position.set(Math.cos(angle) * radius, -0.48, Math.sin(angle) * radius);
    border.scale.set(0.54, 0.64, 0.7);
    border.rotation.y = angle;
    grove.add(border);
    return border;
  });
  const terracotta = new T.MeshStandardMaterial({
    color: 0xb38064, normalMap: m.soil.normalMap, normalScale: new T.Vector2(.2, .2), roughness: .9,
  });
  const beds = species.map((f, i) => {
    const g = group(grove);
    drum(g, m.soil, 0, .10, 0, 2.13, .55);
    const edging = new T.InstancedMesh(new T.BoxGeometry(.51, .32, .25), terracotta, 52);
    const brick = new T.Object3D();
    for (let j = 0; j < edging.count; j++) {
      const row = Math.floor(j / 26);
      const angle = (j % 26 + row * .5) * Math.PI / 13;
      brick.position.set(2.19 * Math.sin(angle), -.07 + row * .32, 2.19 * Math.cos(angle));
      brick.rotation.y = angle;
      brick.updateMatrix();
      edging.setMatrixAt(j, brick.matrix);
      edging.setColorAt(j, new T.Color().setScalar(.79 + .18 * Math.sin(j * 3.67)));
    }
    g.add(edging);
    const bloom = donorPlant(i);
    bloom.scale.setScalar(1.12);
    g.add(bloom);
    g.userData.bloom = bloom;
    // A small willow shelf beside each flower head gives the moth room to fold its wings.
    const perch = group(g);
    const y = perchTop(i);
    for (const pos of [-0.6, -0.3, 0, 0.3, 0.6])
      box(perch, m.wood, pos, y - 0.045, 0, 0.265, 0.09, 1.75 - 0.44 * Math.abs(pos));
    for (const x of [-0.5, 0.5]) box(perch, m.copper, x, y * 0.5 - 0.02, 0, 0.042, y - 0.08, 0.042);
    g.userData.perch = perch;
    const card = new T.Mesh(
      new T.PlaneGeometry(0.63, 0.81),
      new T.MeshStandardMaterial({ map: fieldCard(i), roughness: 0.82 }),
    );
    card.position.set(0.99, 1.23, -1.01);
    g.add(card);
    box(g, m.wood, .99, 1.23, -1.034, .65, .83, .04);
    const albumCard = card.clone();
    albumCard.position.set(1.03 + i * 0.43, 0.56, 0.22);
    albumCard.rotation.x = -Math.PI / 2;
    albumCard.scale.setScalar(0.52);
    grove.add(albumCard);
    const mapTag = caption(g, f.name + '  ' + genotype(f.mask), 0, 2.7, 0, 9);
    mapTag.layers.set(1);
    const tag = caption(g, f.name, 0.98, 1.79, -1.01, 1.58);
    tag.layers.set(2);
    box(g, m.copper, 0.98, 0.84, -1.01, 0.044, 1.72, 0.044);
    return g;
  });
  const moth = group(grove),
    poseWings = silkWings(moth, kit),
    wingbeat = mothWingbeat();
  oval(moth, m.copper, 0, 0.035, -0.16, 0.168, 0.155, 0.74);
  oval(moth, m.paper, 0, 0.12, 0.43, 0.17, 0.16, 0.27);
  for (const side of [-1, 1]) {
    const antenna = box(moth, m.copper, side * 0.14, 0.22, 0.81, 0.025, 0.025, 0.46);
    antenna.rotation.y = side * 0.48;
  }
  for (const side of [-1, 1])
    for (const station of [-0.28, 0, 0.28]) {
      const a = new T.Vector3(side * 0.11, -0.025, station),
        knee = new T.Vector3(side * 0.24, -0.085, station + 0.035);
      const foot = new T.Vector3(side * 0.27, -0.236, station - 0.04);
      for (const [start, end] of [
        [a, knee],
        [knee, foot],
      ]) {
        const direction = end.clone().sub(start),
          mid = start.clone().lerp(end, 0.5);
        const leg = box(moth, m.dark, mid.x, mid.y, mid.z, 0.017, direction.length(), 0.019);
        leg.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), direction.normalize());
      }
      oval(moth, m.dark, foot.x, -0.231, foot.z - 0.023, 0.021, 0.009, 0.048);
    }
  const gardenRiders = gardeners.map((gardener, i) => {
    const actor = copyRig(gardener, moth);
    actor.rig.position.set(0, 0.165, i ? -0.31 : 0.31);
    actor.rig.scale.setScalar(0.5);
    actor.prop.visible = actor.shadow.visible = false;
    const saddle = oval(moth, m.wood, 0, 0.147, i ? -0.31 : 0.31, 0.218, 0.079, 0.198);
    for (const side of [-1, 1])
      box(moth, m.copper, side * 0.165, 0.066, saddle.position.z, 0.038, 0.19, 0.093);
    return actor;
  });
  const pollenDots = Array.from({ length: 6 }, (_, i) =>
    oval(
      moth,
      m.amber,
      (i < 3 ? -1 : 1) * (0.42 + (i % 3) * 0.18),
      0.13,
      -0.12 + (i % 3) * 0.1,
      0.075,
      0.04,
      0.095,
    ),
  );
  moth.scale.setScalar(1.85);
  const grains = Array.from({ length: 12 }, (_, j) =>
    oval(grove, j % 2 ? m.amber : m.paper, 0, 0, 0, 0.042, 0.036, 0.042),
  );
  let oldHeading = 0;
  const yard = inspectionYard(rooms.cart, kit, models, gardeners);
  for (const room of [grove, rooms.cart]) {
    room.traverse(part => {
      if (!(part instanceof T.Mesh)) return;
      const materials = Array.isArray(part.material) ? part.material : [part.material];
      if (materials.some(material => material.transparent)) return;
      part.receiveShadow = true;
      // The floor and dense, low planting receive the shadows from the moth, tram and buildings.
      if (part !== floor && !(part instanceof T.InstancedMesh) && !part.geometry.attributes.color) part.castShadow = true;
    });
  }
  const concert = group(world),
    hammers: T.Group[] = [],
    bellBodies: T.Group[] = [];
  for (const x of [-7, -3.5, 0, 3.5, 7]) {
    install(concert, models.pane, x, 0.06, -2.2, 1.72);
    install(concert, models.pipe, x, -0.45, -1.9, 0.8);
  }
  box(concert, m.wood, 0, -0.42, 0, 22, 0.8, 5.4);
  for (const x of [-9, 0, 9]) {
    box(concert, m.iron, x, 2.7, -0.75, 0.25, 5.6, 0.25);
    const lamp = models.lantern.clone(true);
    lamp.position.set(x, 5.4, -0.65);
    concert.add(lamp);
  }
  box(concert, m.copper, 0, 5.24, -0.75, 18.4, 0.18, 0.18);
  const levers: T.Group[] = [],
    strikeAge = Array<number>(6).fill(3),
    lastStrike = [0, 0];
  for (const x of [-4.5, 4.5]) {
    box(concert, m.wood, x, 0.7, -0.04, 2.86, 0.18, 0.57);
    for (const end of [-1, 1]) box(concert, m.iron, x + end * 1.2, 0.34, -0.04, 0.11, 0.69, 0.5);
  }
  for (let i = 0; i < 6; i++) {
    const x = -7.5 + i * 3,
      g = group(concert);
    g.position.set(x, 4.9, -0.4);
    const radius = 1.08 - i * 0.07;
    box(g, m.dark, 0, 0.08, 0, 0.1, 0.82, 0.12);
    const profile = [
      [0.1, 0],
      [0.3, -0.1],
      [0.46, -0.4],
      [0.56, -0.8],
      [0.7, -1.15],
      [0.97, -1.4],
      [1.04, -1.47],
      [0.96, -1.55],
      [0.82, -1.45],
    ];
    const shell = new T.Mesh(
      new T.LatheGeometry(
        profile.map(([r, y]) => new T.Vector2(r * radius, y)),
        36,
      ),
      m.copper,
    );
    g.add(shell);
    box(g, m.iron, 0, 0.35, 0, radius * 1.38, 0.13, 0.25);
    const hammer = group(g);
    hammer.position.y = -0.83;
    box(hammer, m.iron, 0, -0.54, 0, 0.08, 1.18, 0.08);
    oval(hammer, m.dark, 0, -1.1, 0, 0.16, 0.18, 0.16);
    const keyX = (i < 3 ? -4.5 : 4.5) + ((i % 3) - 1) * 0.88;
    const lever = group(concert);
    lever.position.set(keyX, 0.86, -0.1);
    box(lever, m.copper, 0, 0, 0.13, 0.09, 0.09, 0.52);
    box(lever, m.wood, 0, 0.025, 0.34, 0.26, 0.12, 0.18);
    const y = 2.57 + (i % 3) * 0.16;
    box(concert, m.copper, keyX, (y + 0.84) * 0.5, -0.23, 0.032, y - 0.84, 0.032);
    box(concert, m.iron, (x + keyX) * 0.5, y, -0.23, Math.max(0.05, Math.abs(x - keyX)), 0.045, 0.045);
    box(concert, m.copper, x, (y + 3.79) * 0.5, -0.23, 0.03, 3.79 - y, 0.03);
    levers.push(lever);
    hammers.push(hammer);
    bellBodies.push(g);
  }
  const upstairs = group(concert);
  upstairs.position.set(1.95, 1.8, -9.54);
  // The answering window is the top floor of the house opposite the belfry.
  for (let floor = 0; floor < 5; floor++) {
    const y = 0.65 - floor * 4.2;
    box(upstairs, m.brick, 0, y, -2.12, 5.4, 4.2, 3.8);
    if (floor) {
      for (const x of [-1.35, 1.35]) {
        box(upstairs, m.dark, x, y + 0.3, -0.18, 1.36, 1.95, 0.12);
        box(upstairs, m.blue, x, y + 0.32, -0.09, 1.12, 1.68, 0.06);
        box(upstairs, m.copper, x, y + 0.23, -0.035, 1.12, 0.06, 0.065);
        box(upstairs, m.wood, x, y - 0.72, -0.12, 1.51, 0.13, 0.37);
      }
    }
    box(upstairs, m.iron, 0, y - 1.97, -0.17, 5.52, 0.12, 0.18);
  }
  box(upstairs, m.iron, 0, 2.96, -2.05, 5.78, 0.28, 4.24);
  box(upstairs, m.iron, 0, 2.82, -0.75, 5.67, 0.19, 1.57);
  box(upstairs, m.wood, 0, 0.43, -0.12, 2.55, 0.16, 0.62);
  const windowGlow = new T.MeshStandardMaterial({
    color: 0x9d8061,
    emissive: 0xf8bd75,
    emissiveIntensity: 0.1,
    roughness: 0.68,
  });
  box(upstairs, m.dark, 0, 1.31, -0.18, 2.25, 1.91, 0.18);
  box(upstairs, windowGlow, 0, 1.34, -0.045, 2.02, 1.65, 0.11);
  box(upstairs, m.wood, 0, 1.34, 0.045, 0.086, 1.74, 0.1);
  box(upstairs, m.wood, 0, 1.42, 0.04, 2.1, 0.087, 0.1);
  const shutters = [-1, 1].map((side) => {
    const hinge = group(upstairs);
    hinge.position.set(side * 1.13, 1.32, 0.09);
    for (let j = 0; j < 8; j++) box(hinge, m.blue, -side * 0.4, j * 0.21 - 0.71, 0, 0.79, 0.17, 0.095);
    box(hinge, m.iron, -side * 0.67, 0, 0.065, 0.09, 1.68, 0.08);
    return hinge;
  });
  const handbell = group(upstairs);
  handbell.position.set(0.26, 2.12, 0.36);
  box(upstairs, m.iron, 0.26, 2.17, 0.16, 0.09, 0.12, 0.58);
  box(handbell, m.wood, 0, -0.17, 0, 0.073, 0.34, 0.07);
  const brassBell = new T.Mesh(
    new T.LatheGeometry(
      [
        new T.Vector2(0.04, 0),
        new T.Vector2(0.13, -0.1),
        new T.Vector2(0.16, -0.27),
        new T.Vector2(0.23, -0.34),
        new T.Vector2(0.21, -0.36),
      ],
      22,
    ),
    m.copper,
  );
  brassBell.position.y = -0.25;
  handbell.add(brassBell);
  oval(handbell, m.dark, 0, -0.58, 0, 0.054, 0.078, 0.05);
  install(upstairs, models.flowers, -0.8, 0.48, 0.19, 0.36);
  const musicians = gardeners.map((g, i) => {
    const actor = copyRig(g, concert);
    actor.rig.position.set(i ? 4.6 : -4.6, 0, 0.52);
    actor.prop.visible = false;
    return actor;
  });
  const basin = rooms.shutter;
  const masonry = cisternWall();
  const cisternSolids = [meshBounds(box(basin, masonry, 0, -28, -3.1, 89, 60, 1.4))];
  for (let i = 0; i < 8; i++) {
    const x = -42 + i * 12;
    box(basin, m.iron, x, -27, -2.1, 0.52, 60, 0.8);
    for (const y of [-12, -31, -49]) box(basin, m.copper, x + 4, y, -1.74, 8, 0.22, 0.34);
  }
  box(basin, m.water, 0, -0.12, -0.68, 89, 0.35, 3);
  const bubbles = new T.InstancedMesh(new T.SphereGeometry(1, 6, 4), m.water, 95);
  basin.add(bubbles);
  const bubbleForm = new T.Object3D();
  for (let i = 0; i < 14; i++) {
    const x = ((i % 7) - 3) * 13,
      y = i < 7 ? -20 : -43;
    install(basin, models.frame, x, y, -1.36, 2.0, i * 0.16);
    install(basin, models.pipe, x - 3, y - 2.5, -1.24, 1.7, i * 0.35);
  }
  const updateIntakes = intakeWorks(basin, kit);
  const updateBell = divingBell(basin, kit, gardeners);
  const home = caption(basin, 'Surface well', -2.65, 1.44, -0.11, 1.82);
  function update(c: District, f: Fieldwork, dt: number, sequence?: FieldScene, sceneTime = 0) {
    for (const [id, g] of Object.entries(rooms)) g.visible = id === c;
    concert.visible = c === 'shutter' && f.music.active;
    if (concert.visible) {
      basin.visible = false;
      const wake = sequence === 'aftersong' ? T.MathUtils.smoothstep(sceneTime, 1.21, 2.83) : 0;
      windowGlow.emissiveIntensity = 0.06 + wake * 0.91;
      shutters.forEach((shutter, i) => (shutter.rotation.y = (i ? 1 : -1) * (0.51 + wake * 1.22)));
      handbell.rotation.z = sequence === 'aftersong' ? answeringBell(sceneTime) : 0;
      musicians.forEach((actor, i) => {
        const x = actor.rig.position.x,
          goal = (i ? 4.5 : -4.5) + (f.music.selection[i] - 1) * 0.88;
        const next = T.MathUtils.damp(x, goal, 15, dt);
        gait(actor, (next - x) / Math.max(dt, 0.001), 0, f.music.held[i], dt);
        if (lastStrike[i] !== f.music.strikes[i]) strikeAge[i * 3 + f.music.keys[i]] = 0;
        lastStrike[i] = f.music.strikes[i];
        actor.rig.position.x = next;
        actor.rig.rotation.y = Math.abs(next - x) > 0.02 ? (Math.sign(next - x) * Math.PI) / 2 : Math.PI;
        actor.shadow.position.set(next, 0.012, 0.52);
      });
      hammers.forEach((hammer, i) => {
        const side = Math.floor(i / 3),
          selected = f.music.keys[side] === i % 3;
        strikeAge[i] += dt;
        const age = sequence === 'aftersong' && i % 3 === 1 ? sceneTime + 0.06 : strikeAge[i];
        const swing = Math.sin(age * (10.2 + i * 0.46)) * Math.exp(-age * 2.45);
        bellBodies[i].rotation.z = swing * 0.14;
        hammer.rotation.z = -swing * 0.6;
        levers[i].rotation.x = T.MathUtils.damp(
          levers[i].rotation.x,
          selected && f.music.held[side] ? 0.42 : 0,
          18,
          dt,
        );
      });
      return { x: 0, y: 2.65, z: 0 };
    }
    if (c === 'bridge') {
      const s = f.moth;
      nurseryWind(s.clock, s.x, s.z);
      const resting = s.landed;
      moth.position.set(s.x, s.altitude, s.z);
      const turn = Math.atan2(Math.sin(s.heading - oldHeading), Math.cos(s.heading - oldHeading));
      oldHeading = s.heading;
      moth.rotation.y = s.heading;
      moth.rotation.z = T.MathUtils.damp(
        moth.rotation.z,
        (T.MathUtils.clamp((-turn / Math.max(0.001, dt)) * 0.15, -0.29, 0.29) * s.speed) / 5.7,
        7,
        dt,
      );
      gardenRiders.forEach((r, i) => {
        const reach = Math.max(0, 1 - Math.abs((s.clock - s.sampledAt - 0.28) / 0.34));
        gait(r, 0, 0, i ? resting : reach > 0.12, dt);
        r.body.rotation.x = i ? (resting ? -0.24 : 0.19 + s.speed * 0.03) : 0.18 + reach * 0.6;
        r.body.rotation.z = i ? 0 : -reach * 0.26;
        r.body.position.y = i ? 0 : -reach * 0.12;
      });
      const stroke = wingbeat(dt, s.speed, s.folded, s.landed);
      poseWings(stroke.angle, stroke.flex);
      const progress = (s.clock - s.sampledAt) / 0.68;
      grains.forEach((grain, j) => {
        const phase = progress - j * 0.025;
        grain.visible = phase >= 0 && phase <= 1 && s.perched >= 0;
        if (!grain.visible) return;
        const donor = flowerPosition(s.perched, s.clock),
          target = moth.position;
        grain.position.set(
          T.MathUtils.lerp(donor.x + 0.35 * Math.sin(j), target.x + Math.sin(s.heading) * 0.58, phase),
          T.MathUtils.lerp(1.58, target.y + 0.54, phase) + Math.sin(phase * Math.PI) * 0.39,
          T.MathUtils.lerp(donor.z + 0.33 * Math.cos(j), target.z + Math.cos(s.heading) * 0.58, phase),
        );
      });
      pollenDots.forEach((dot, i) => (dot.visible = !!(s.pollen & (1 << i))));
      gardenMail(s, dt, sequence, sceneTime);
      const position = { x: s.x, y: moth.position.y, z: s.z };
      beds.forEach((g, i) => {
        const p = flowerPosition(i, s.clock);
        g.position.set(species[i].x, 0, species[i].z);
        (g.userData.perch as T.Group).position.set(p.x - species[i].x, 0, p.z - species[i].z);
        const bloom = g.userData.bloom as T.Object3D;
        bloom.position.set(.78, .38, 0);
        bloom.rotation.x = T.MathUtils.damp(bloom.rotation.x, (p.z - species[i].z) * .21, 5, dt);
        const contact = s.perched === i && resting;
        const age = s.clock - s.sampledAt;
        const recoil = contact && age >= 0 && age < 1.2 ? .26 * Math.sin(age * 18) * Math.exp(-age * 4.7) : 0;
        const tilt = -.23 * (p.x - species[i].x) + .065 * Math.sin(s.clock + i) + (contact ? .24 : 0) + recoil;
        bloom.rotation.z = T.MathUtils.damp(bloom.rotation.z, tilt, 15, dt);
        bloom.scale.y = T.MathUtils.damp(bloom.scale.y, s.perched === i && resting ? 0.92 : 1.12, 6, dt);
      });

      foliage.forEach((leaf, i) => (leaf.rotation.z = Math.sin(s.clock * 0.7 + i) * 0.035));
      return position;
    }
    if (c === 'cart') return yard.update(f.rail, dt, sequence, sceneTime);
    const s = f.dive;
    masonry.uniforms.clock.value = s.current + sceneTime;
    for (let j = 0; j < bubbles.count; j++) {
      const rise = (j * 0.567 + s.current * (0.026 + (j % 4) * 0.003)) % 1,
        r = 0.055 + (j % 5) * 0.023;
      bubbleForm.position.set(
        ((j * 17.61) % 87) - 43 + 0.35 * Math.sin(s.current + j),
        -56 + rise * 56,
        0.76 + Math.sin(j) * 0.5,
      );
      bubbleForm.scale.set(r, r * 1.25, r);
      bubbleForm.updateMatrix();
      bubbles.setMatrixAt(j, bubbleForm.matrix);
    }
    bubbles.instanceMatrix.needsUpdate = true;
    const swimmer = updateBell(s, dt, sequence, sceneTime);
    home.visible = !sequence;
    updateIntakes(s, dt);
    return swimmer;
  }
  function hide() {
    concert.visible = false;
    Object.values(rooms).forEach((g) => (g.visible = false));
  }
  return { update, hide, cisternSolids, yardSolids: yard.cameraSolids };
}
