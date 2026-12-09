import { splitPane, type GardenerId } from '../input/seats.ts';
import * as T from 'three';
import { kicked } from './lens.ts';
import { markerLayer } from './seat-marker.ts';
import { poseArms } from './gardener-arms.ts';
import { roofKit } from './roof-kit.ts';
import type { Surfaces } from './surfaces.ts';
import { copyRig, moveRig, type Gardener } from './actors.ts';
import { neighborhood } from './neighborhood.ts';
import { runnerBean } from './garden.ts';
import { landing, landingSolids, type Delivery } from '../campaign/shutter/delivery.ts';
import { orbit, followBoom } from './orbit.ts';
import type { Look } from '../input/look.ts';
const carriedOffset = new T.Vector3();
export function carriedPlanterPosition(carrier: T.Object3D) {
  carrier.updateWorldMatrix(true, false);
  return carriedOffset.set(0, 0.385, 0.505).applyMatrix4(carrier.matrixWorld);
}
export function fourthFloor(surfaces: Surfaces, gardeners: Gardener[]) {
  const room = new T.Scene(),
    kit = roofKit(surfaces),
    { group, box, drum, oval, mats: m } = kit;
  room.environment = surfaces.sky;
  room.environmentIntensity = 0.48;
  const backdrop = neighborhood(room, surfaces, true),
    origin = new T.Vector3();
  room.add(new T.HemisphereLight(0xffeed1, 0x707e83, 1.75));
  const light = new T.DirectionalLight(0xffc588, 2.3);
  light.position.set(-5, 7, 5);
  room.add(light);
  const set = group(room),
    paint = new T.MeshStandardMaterial({ color: 0x486d66, roughness: 0.7 });
  function masonry(x: number, y: number, w: number, h: number) {
    const geo = new T.BoxGeometry(w, h, 0.45),
      uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w * 0.68, uv.getY(i) * h * 0.68);
    const mesh = new T.Mesh(geo, m.brick);
    mesh.position.set(x, y, -2.42);
    set.add(mesh);
  }
  masonry(-4, 1.75, 10.1, 4.9);
  masonry(6.1, 1.75, 3.1, 4.9);
  masonry(2.8, 0.22, 3.5, 0.68);
  masonry(2.8, 3.98, 3.6, 0.71);
  box(set, m.landingSlate, 0, -0.14, 0, 13.5, 0.28, 5.15);
  for (let i = 0; i < 18; i++) box(set, m.iron, -6.25 + i * 0.74, 0.49, 2.52, 0.031, 0.98, 0.042);
  box(set, m.copper, 0, 1.03, 2.52, 13.4, 0.08, 0.09);
  box(set, m.wood, 2.72, 0.7, -1.73, 3.4, 0.22, 0.5);
  for (const x of [1.1, 4.48]) box(set, m.wornSteel, x, 2.16, -2.07, 0.19, 2.93, 0.24);
  box(set, m.wornSteel, 2.78, 3.59, -2.07, 3.55, 0.16, 0.24);
  // Fasteners and drip edge catch the kitchen light in the delivery close-up.
  for (const x of [1.1, 4.48]) {
    for (const y of [0.94, 2.23, 3.48]) {
      oval(set, m.copper, x, y, -1.945, 0.03, 0.03, 0.019);
    }
  }
  box(set, m.wornSteel, 2.72, 0.739, -1.474, 3.42, 0.08, 0.042);

  const kitchen = new T.MeshStandardMaterial({
    color: 0xd9aa74,
    emissive: 0xc79559,
    emissiveIntensity: 0.43,
  });
  box(set, kitchen, 2.78, 2.17, -4.1, 4.8, 4.92, 0.16);
  box(set, m.wood, 2.78, 0.72, -2.9, 3.68, 0.16, 2.36);
  box(set, m.wood, 2.78, 3.68, -2.9, 3.68, 0.16, 2.36);
  for (const x of [0.98, 4.61]) box(set, kitchen, x, 2.16, -2.97, 0.14, 3.07, 2.35);
  for (let j = 0; j < 19; j++) box(set, m.paper, 1.05 + j * 0.19, 1.18, -3.92, 0.16, 0.92, 0.055);
  box(set, paint, 2.78, 1.62, -3.86, 3.86, 0.07, 0.09);
  // Cotton café curtains hang in soft pleats from the inner lintel.
  const linen = new T.MeshStandardMaterial({ color: 0xe7d9b5, side: T.DoubleSide, roughness: 1 });
  for (const side of [-1, 1]) {
    const cloth = new T.PlaneGeometry(0.75, 2.35, 18, 14),
      v = cloth.attributes.position;
    for (let j = 0; j < v.count; j++) {
      const x = v.getX(j),
        y = v.getY(j),
        u = (y + 1.175) / 2.35;
      v.setXYZ(
        j,
        x * (0.45 + 0.55 * u) + side * 0.22 * (1 - u),
        y + 0.05 * Math.cos(x * 23) * (1 - u),
        0.085 * Math.sin(x * 34),
      );
    }
    cloth.computeVertexNormals();
    const curtain = new T.Mesh(cloth, linen);
    curtain.position.set(2.77 + side * 1.32, 2.44, -2.56);
    set.add(curtain);
  }
  oval(set, m.copper, 1.91, 1.64, -2.99, 0.18, 0.18, 0.16);
  drum(set, m.dark, 1.91, 1.83, -2.99, 0.11, 0.035);
  const handle = new T.Mesh(new T.TorusGeometry(0.115, 0.014, 8, 22, Math.PI), m.iron);
  handle.position.set(1.91, 1.8, -2.98);
  set.add(handle);
  box(set, m.copper, 1.72, 1.69, -2.98, 0.17, 0.047, 0.06).rotation.z = -0.45;
  const number = kit.label(set);
  kit.letter(number, 'IV  ·  SEN');
  number.position.set(4.96, 1.68, -2.1);
  number.scale.set(0.9, 0.25, 1);
  const west = kit.label(set);
  kit.letter(west, 'Fourth floor   →');
  west.position.set(-3.63, 1.4, -2.11);
  west.scale.set(1.56, 0.39, 1);
  for (const x of [1.54, 3.85]) {
    box(set, m.wood, x, 1.4, -2.93, 0.72, 0.09, 0.38);
    for (let k = 0; k < 3; k++)
      drum(set, k % 2 ? m.paper : m.copper, x + (k - 1) * 0.2, 1.56, -2.92, 0.084, 0.22);
  }
  const sash = group(set);
  for (const x of [1.19, 2.78, 4.36]) box(sash, paint, x, 1.54, -1.97, 0.07, 1.59, 0.11);
  for (const y of [0.76, 1.52, 2.31]) box(sash, paint, 2.78, y, -1.97, 3.21, 0.075, 0.11);
  const cord = box(set, m.copper, 3.99, 1.16, -1.46, 0.029, 1.47, 0.029);
  const pull = oval(set, m.copper, 3.99, 0.5, -1.46, 0.105, 0.08, 0.08);
  box(set, m.wood, -3.75, 0.4, -0.33, 1.3, 0.14, 0.58);
  for (const x of [-4.24, -3.26]) box(set, m.iron, x, 0.18, -0.33, 0.11, 0.37, 0.4);
  const pot = group(set);
  pot.scale.setScalar(0.85);
  const clay = new T.MeshStandardMaterial({ color: 0xad6347, roughness: 0.81 });
  const bowl = new T.Mesh(new T.CylinderGeometry(0.29, 0.2, 0.34, 36), clay);
  bowl.position.y = 0.17;
  pot.add(bowl);
  drum(pot, clay, 0, 0.026, 0, 0.211, 0.051);
  for (const side of [-1, 1]) {
    const ear = new T.Mesh(new T.TorusGeometry(0.066, 0.019, 8, 24), clay);
    ear.position.set(side * 0.224, 0.275, -0.17);
    ear.rotation.y = side * 0.53;
    pot.add(ear);
  }
  drum(pot, clay, 0, 0.35, 0, 0.315, 0.09);
  drum(pot, m.soil, 0, 0.401, 0, 0.28, 0.027);
  const bean = runnerBean(23);
  bean.scale.setScalar(0.72);
  bean.position.y = 0.38;
  pot.add(bean);
  const tag = group(pot);
  tag.position.set(0.32, 0.45, 0.09);
  box(tag, m.wood, 0, 0.13, 0, 0.028, 0.38, 0.022);
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 185;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#dbcaa5';
  ctx.fillRect(0, 0, 384, 185);
  ctx.fillStyle = '#453e34';
  ctx.font = 'italic 40px Georgia';
  ctx.fillText('Runner beans', 17, 55);
  ctx.font = '30px Georgia';
  ctx.fillText('Mrs. Sen', 17, 104);
  ctx.font = '22px Georgia';
  ctx.fillText('Fourth-floor landing', 17, 150);
  const ink = new T.CanvasTexture(canvas);
  ink.colorSpace = T.SRGBColorSpace;
  const address = new T.MeshStandardMaterial({ map: ink });
  const face = new T.Mesh(new T.BoxGeometry(0.5, 0.24, 0.022), [
    m.paper,
    m.paper,
    m.paper,
    m.paper,
    address,
    address,
  ]);
  face.position.y = 0.44;
  tag.add(face);
  // The resident reaches around the right curtain. Her sleeve stays inside the jamb.
  const sleeve = group(set),
    wool = new T.MeshStandardMaterial({ color: 0x676270, roughness: 1 }),
    skin = new T.MeshStandardMaterial({ color: 0xa97657, roughness: 0.84 });
  const upper = oval(sleeve, wool, 1.04, 0.51, -0.63, 0.23, 0.24, 1.15);
  upper.rotation.set(0.33, -0.95, 0);
  const lower = oval(sleeve, wool, 0.29, 0.16, -0.15, 0.162, 0.168, 0.49);
  lower.rotation.set(0.32, -0.76, 0);
  const wrist = oval(sleeve, skin, 0.06, 0.008, 0.07, 0.118, 0.085, 0.18);
  wrist.rotation.y = -0.67;
  for (let j = 0; j < 4; j++) {
    const finger = oval(
      sleeve,
      skin,
      -0.032 + (j - 1.5) * 0.039,
      -0.045,
      0.185 + 0.013 * Math.sin(j),
      0.023,
      0.026,
      0.079,
    );
    finger.rotation.set(0.39, -0.52, 0);
  }
  const actors = gardeners.map((a) => copyRig(a, set));
  actors.forEach((a) => (a.prop.visible = false));
  const cams = actors.map(() => new T.PerspectiveCamera(44, 1, 0.07, 150)),
    booms = [followBoom(), followBoom()],
    focus = new T.Vector3();
  let handover = 0,
    grip = 0,
    travelTime = 0;
  let lastPhase: Delivery['phase'] | undefined;
  const startPot = new T.Vector3(),
    goalPot = new T.Vector3();
  return (
    s: Delivery,
    r: T.WebGLRenderer,
    w: number,
    h: number,
    views: Look[],
    dt: number,
    t: number,
    film: number | null,
    leftGardener: GardenerId = 0,
  ) => {
    const people = [s.seed, s.fan],
      received = s.phase === 'received';
    handover = T.MathUtils.damp(handover, received ? 1 : 0, 3, dt);
    sleeve.visible = received;
    const carrying = s.phase === 'carry';
    if (lastPhase !== s.phase) {
      travelTime = lastPhase === undefined ? 1 : 0;
      startPot.copy(pot.position);
      if (lastPhase === undefined) grip = carrying ? 1 : 0;
      lastPhase = s.phase;
    }
    travelTime = Math.min(1, travelTime + dt / 0.34);
    grip = T.MathUtils.damp(grip, carrying ? 1 : 0, 15, dt);
    sleeve.position.set(2.62, 1.28, -2.48 + 0.76 * Math.sin(Math.min(1, handover * 1.24) * Math.PI * 0.68));
    sash.position.y = s.sash * 1.09;
    pull.position.y = 0.5 - s.sash * 0.18;
    cord.scale.y = 1.47 + s.sash * 0.18;
    tag.rotation.y = Math.PI * (0.5 + 0.5 * s.turn);
    actors.forEach((a, i) => {
      moveRig(a, people[i], t, i ? s.sash > 0.06 : s.phase === 'carry' || s.phase === 'label', dt);
      a.shadow.visible = true;
      a.shadow.position.set(people[i].x, 0.012, people[i].z);
    });
    const carrier = actors[0];
    poseArms(carrier.legs, carrier.phase.value, carrier.stride.value, carrier.tool.value, false, grip);
    if (s.phase === 'pickup') goalPot.set(-3.75, 0.48, -0.33);
    else if (carrying) {
      goalPot.copy(carriedPlanterPosition(carrier.rig));
      // The loaded hands share the body's walking dip. Keep the pot ears under the palms.
      goalPot.y -=
        carrier.stride.value *
        (0.049 + 0.01 * Math.cos(2 * carrier.phase.value)) *
        carrier.body.children[0].scale.y;
    } else goalPot.set(landing.sill.x, 0.82, -1.46 - handover * 0.45);
    const eased = travelTime * travelTime * (3 - 2 * travelTime);
    pot.position.copy(startPot).lerp(goalPot, eased);
    if (travelTime < 1 && (carrying || s.phase === 'label')) {
      const dx = pot.position.x - carrier.rig.position.x,
        dz = pot.position.z - carrier.rig.position.z;
      // Swing around the jacket on a tight turn between bench and hands.
      const length = Math.hypot(dx, dz);
      if (length < 0.49) {
        const angle = length > 0.0001 ? Math.atan2(dx, dz) : carrier.rig.rotation.y;
        pot.position.x = carrier.rig.position.x + 0.49 * Math.sin(angle);
        pot.position.z = carrier.rig.position.z + 0.49 * Math.cos(angle);
      }
      pot.position.y += 0.06 * Math.sin(eased * Math.PI);
    }
    const yaw = carrying ? carrier.rig.rotation.y : 0;
    pot.rotation.y +=
      Math.atan2(Math.sin(yaw - pot.rotation.y), Math.cos(yaw - pot.rotation.y)) * (1 - Math.exp(-19 * dt));
    for (let i = 0; i < (film === null ? 2 : 1); i++) {
      const { x, width } = splitPane(w, i, leftGardener, film !== null);
      const cam = cams[i];
      cam.aspect = width / h;
      if (film !== null) {
        const wide = T.MathUtils.smoothstep(film, 7.6, 13);
        cam.position.set(3.28 - wide * 2.32, 1.8 + wide * 1.18, 0.61 + wide * 4.38);
        focus.set(2.67, 1.39, -1.65);
        cam.lookAt(focus);
      } else {
        const p = people[i];
        focus.set(p.x, p.y + 0.62, p.z);
        cam.position.set(p.x - 0.32, p.y + 2.27, p.z + 4.65);
        orbit(cam, focus.x, focus.y, focus.z, views[i]);
        booms[i](cam, focus, landingSolids, dt);
      }
      backdrop(t, origin.copy(cam.position), s.seed.x, true, dt);
      // Each pane marks only its own gardener; the closing film marks neither.
      cam.layers.disable(markerLayer(1 - i));
      if (film !== null) cam.layers.disable(markerLayer(i));
      else cam.layers.enable(markerLayer(i));
      cam.fov = kicked(44);
      cam.updateProjectionMatrix();
      r.setViewport(x, 0, width, h);
      r.setScissor(x, 0, width, h);
      r.render(room, cam);
    }
  };
}
