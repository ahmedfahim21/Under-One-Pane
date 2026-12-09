import { leafScale } from '../campaign/shutter/footholds.ts';
import { fourthFloor } from './fourth-floor.ts';
import { footprints } from '../core/solid.ts';
import * as T from 'three';
import { landmarks, newPuzzle, vinePoint, stemWidthScale } from '../campaign/bridge/crossing.ts';
import { bumperScale, newCartRun } from '../campaign/freight/railway.ts';
import { newShutterRun } from '../campaign/shutter/footholds.ts';
import { gardener } from './actors.ts';
import { seatMarker } from './seat-marker.ts';
import {
  asVector,
  bridgeWorld,
  exitRing,
  fanRing,
  gusts,
  latch,
  latchLight,
  latchRing,
  leaves,
  seedRing,
  stems,
  twist,
  up,
  vine,
} from './bridge.ts';
import { type Reel } from './cinematics.ts';
import { openBridgeLeaf } from './garden.ts';
import { dressStage } from './dressing.ts';
import { makeCartWorld } from './freight.ts';
import { loadProp as readProp } from './models.ts';
import { neighborhood } from './neighborhood.ts';
import { paint, scene } from './scenery.ts';
import { makeShutterWorld } from './shutter.ts';
import { loadSurfaces } from './surfaces.ts';
import { makePassageView } from './workshop.ts';

import type { Chapter } from '../campaign/types.ts';
export async function buildScenes(loaded: () => void, loadingSurfaces: () => void) {
  async function loadProp(...args: Parameters<typeof readProp>) {
    const model = await readProp(...args);
    loaded();
    return model;
  }
  const [
    fanProp,
    seedProp,
    rootPlanter,
    bridgeLatch,
    roofVent,
    maintenanceCart,
    rotor,
    seedProjectile,
    wagon,
    lever,
    bumper,
    door,
    sign,
    spinner,
    slats,
    leafStep,
    shutterCrank,
  ] = await Promise.all([
    loadProp('fan', 0.63, 'hand'),
    loadProp('seed-launcher', 0.72, 'hand'),
    loadProp('root-planter', footprints['root-planter'], 'ground'),
    loadProp('bridge-latch', footprints['bridge-latch'], 'ground'),
    loadProp('roof-vent', footprints['roof-vent'], 'ground'),
    loadProp('maintenance-cart', footprints['maintenance-cart'], 'ground'),
    loadProp('fan-rotor', 0.38, 'center'),
    loadProp('seed-projectile', 0.18, 'center'),
    loadProp('cart', footprints['cart'], 'ground'),
    loadProp('cart-switch', footprints['cart-switch'], 'ground'),
    loadProp('vine-bumper', footprints['vine-bumper'], 'ground'),
    loadProp('station-door', footprints['station-door'], 'ground'),
    loadProp('track-sign', footprints['track-sign'], 'ground'),
    loadProp('wind-spinner', footprints['wind-spinner'], 'ground'),
    loadProp('shutter-slats', footprints['shutter-slats'], 'ground'),
    loadProp('vine-step', footprints['vine-step'], 'ground'),
    loadProp('shutter-crank', footprints['shutter-crank'], 'ground'),
  ]);
  const rotorAxle = new T.Group();
  rotorAxle.name = 'fanRotor';
  rotorAxle.position.set(0, 0.565, 0.173);
  rotor.rotation.x = Math.PI / 2;
  rotorAxle.add(rotor);
  fanProp.children[0].add(rotorAxle);
  const shots = Array.from({ length: 3 }, () => {
    const mesh = seedProjectile.clone(true);
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, age: Infinity, origin: new T.Vector3() };
  });
  const seedTarget = new T.Vector3(-2.63, 0.12, 0);
  let rotorSpeed = 0;
  rootPlanter.position.set(landmarks.seed.x, 0, landmarks.seed.z);
  bridgeLatch.rotation.y = -Math.PI / 6;
  latch.add(bridgeLatch);
  roofVent.position.set(-6.22, 0, 2.45);
  roofVent.rotation.y = Math.PI / 8;
  maintenanceCart.position.set(-6.3, 0, -2.33);
  maintenanceCart.rotation.y = Math.PI / 5;
  bridgeWorld.add(rootPlanter, roofVent, maintenanceCart);
  const railWorld = makeCartWorld(wagon, lever, bumper, door, sign, spinner);
  scene.add(railWorld.group);
  railWorld.group.visible = false;
  const shutterWorld = makeShutterWorld(slats, leafStep, shutterCrank);
  scene.add(shutterWorld.group);
  shutterWorld.group.visible = false;
  const [
    ivo,
    nell,
    branch,
    hoop,
    pane,
    lantern,
    pipe,
    flowers,
    reelProp,
    housing,
    frame,
    fernery,
    derrick,
    regulator,
  ] = await Promise.all([
    loadProp('orange-gardener', 1.15, 'person'),
    loadProp('teal-gardener', 1.18, 'person'),
    loadProp('leafy-branch', 1.6, 'center'),
    loadProp('open-vine-hoop', 1.5, 'ground'),
    loadProp('arched-grid-panel', 2.2, 'ground'),
    loadProp('caged-globe-lantern', 0.42, 'ground'),
    loadProp('curved-pipe-assembly', footprints['curved-pipe-assembly'], 'ground'),
    loadProp('potted-flower-cluster', 1.5, 'ground'),
    loadProp('crank-reel', 1.45, 'ground'),
    loadProp('drum-housing', 1.7, 'ground'),
    loadProp('braced-square-frame', 2, 'ground'),
    loadProp('palm-fernery', 13, 'ground'),
    loadProp('freight-derrick', 13, 'ground'),
    loadProp('tidal-regulator', 13, 'ground'),
  ]);
  // Landmarks remain visible from the approach and from the elevated gallery.
  [bridgeWorld, railWorld.group, shutterWorld.group].forEach((room, i) => {
    const landmark = [fernery, derrick, regulator][i].clone(true);
    landmark.scale.multiplyScalar(0.82);
    landmark.position.set(i === 1 ? -5.8 : 6.5, -5.2, -11.8);
    landmark.rotation.y = i === 1 ? -0.18 : 0.25;
    room.add(landmark);
  });
  const branchTip = branch.clone(true);
  branchTip.scale.multiplyScalar(0.47);
  vine.add(branchTip);
  loadingSurfaces();
  const surfaces = await loadSurfaces();
  loaded();
  for (const landmark of [fernery, derrick, regulator])
    landmark.traverse((node) => {
      if (!(node instanceof T.Mesh)) return;
      for (const m of Array.isArray(node.material) ? node.material : [node.material]) {
        if (!(m instanceof T.MeshStandardMaterial)) continue;
        if (/brick/i.test(m.name)) {
          Object.assign(m, surfaces.brick);
          m.color.setHex(0xb6a499);
          m.normalScale.setScalar(0.62);
        } else if (/iron|copper|verdigris/i.test(m.name)) {
          m.roughnessMap = surfaces.iron.roughnessMap;
          m.normalMap = surfaces.iron.normalMap;
          m.normalScale.setScalar(0.18);
        }
      }
    });
  const finish = (
    m: T.MeshStandardMaterial,
    f: typeof surfaces.wood,
    tint: number,
    rough: number,
    relief: number,
  ) => {
    Object.assign(m, f);
    m.color.setHex(tint);
    m.roughness = rough;
    m.normalScale.setScalar(relief);
    m.needsUpdate = true;
  };
  paint.decking.forEach((m, i) =>
    finish(m, surfaces.wood, [0xa4aab1, 0x959ba3, 0xa1a3a4, 0x929ba2][i], 0.73, 0.84),
  );
  finish(paint.slate, surfaces.roofSlate, 0x78808a, 0.89, 0.66);
  finish(paint.plaster, surfaces.brick, 0x929ca9, 0.91, 1.15);
  finish(paint.edge, surfaces.iron, 0x58675e, 0.69, 0.7);
  finish(paint.steel, surfaces.iron, 0x647670, 0.64, 0.72);
  const neighborhoodWeather = neighborhood(scene, surfaces, false);
  const skyOrigin = new T.Vector3();
  pipe.traverse((o) => {
    if (o instanceof T.Mesh)
      o.material = new T.MeshStandardMaterial({
        ...surfaces.wornSteel,
        normalScale: new T.Vector2(0.38, 0.38),
        color: 0x9f8e7d,
        metalness: 0.5,
        roughness: 0.67,
      });
  });
  finish(paint.soil, surfaces.soil, 0x857d79, 0.88, 0.79);
  for (const texture of Object.values(surfaces.soil)) texture.repeat.set(3, 3);
  scene.background = scene.environment = surfaces.sky;
  scene.backgroundRotation.y = scene.environmentRotation.y = 2.14;
  scene.environmentIntensity = 0.54;
  scene.backgroundBlurriness = 0.07;
  const actors = [gardener(ivo, seedProp), gardener(nell, fanProp)];
  actors.forEach((actor, seat) => seatMarker(seat as 0 | 1, actor.rig));
  const passageView = makePassageView(
    {
      flowers,
      fernery,
      derrick,
      regulator,
      reelProp,
      housing,
      frame,
      branch,
      pane,
      lantern,
      pipe,
      cart: wagon,
      blower: fanProp,
      seed: actors[0].body,
      fan: actors[1].body,
    },
    surfaces,
    actors,
  );
  const stageDetails = dressStage([bridgeWorld, railWorld.group, shutterWorld.group], {
    branch,
    hoop,
    pane,
    lantern,
    pipe,
  });
  function animate(
    chapter: Chapter,
    state: ReturnType<typeof newPuzzle>,
    cart: ReturnType<typeof newCartRun>,
    shutter: ReturnType<typeof newShutterRun>,
    reel: Reel | null,
    filmTime: number,
    seconds: number,
    dt: number,
    oldGrowth: number,
  ) {
    const usingCart = chapter === 'cart',
      usingShutter = chapter === 'shutter',
      usingBridge = chapter === 'bridge';
    const fanPowered = usingCart ? cart.speed > 0.35 : usingShutter ? shutter.bracing : state.blowing;
    rotorSpeed = T.MathUtils.lerp(rotorSpeed, fanPowered ? 27 : 0, Math.min(1, dt * 9));
    rotorAxle.rotation.z = (rotorAxle.rotation.z - rotorSpeed * dt) % (2 * Math.PI);
    [0, 0.31, 0.66].forEach((threshold, index) => {
      if (oldGrowth <= threshold && state.growth > threshold) {
        const shot = shots[index];
        shot.age = 0;
        shot.mesh.visible = true;
        shot.origin.set(state.seed.x + 0.22, state.seed.y + 0.64, state.seed.z + 0.14);
      }
    });
    shots.forEach((shot) => {
      if (!shot.mesh.visible) return;
      shot.age += dt;
      const t = Math.min(1, shot.age / 0.28);
      shot.mesh.position.copy(shot.origin).lerp(seedTarget, t);
      shot.mesh.position.y += Math.sin(Math.PI * t) * 0.38;
      shot.mesh.rotation.set(t * 3, t * 5, 0.12);
      shot.mesh.visible = usingBridge && t < 1 && state.growth > 0;
    });
    if (usingCart) {
      const shunt = reel === 'cart' ? 0.38 * (1 - T.MathUtils.smoothstep(filmTime, 0.12, 3.65)) : 0;
      railWorld.carriage.position.set(cart.x - shunt, 0.018, cart.z);
      railWorld.runningGear(cart, dt);
      railWorld.mail.rotation.x =
        (reel === 'cart' ? Math.sin(filmTime * 9) * Math.exp(-Math.abs(filmTime - 2.55) * 3) * 0.095 : 0) +
        0.013 * Math.sin(seconds * 17) * cart.speed;

      railWorld.posts.forEach((post, i) => {
        const { planted, scale, bulb, marker } = post;
        planted.visible = cart.planted[i];
        planted.scale.setScalar(scale * bumperScale(cart, i));
        bulb.material.color.setHex(i < cart.next ? 0xb6e596 : cart.planted[i] ? 0xe9ca67 : 0xcf7751);
        marker.visible = cart.next <= i;
      });
    }
    if (usingShutter) {
      shutterWorld.seepage(seconds, shutter.opening, shutter.secured);
      const rattle = shutter.secured
        ? 0
        : 0.021 * Math.sin(seconds * 9.4) * (0.5 + 0.5 * Math.sin(seconds * 2.3));
      shutterWorld.movingPanel.position.y = shutter.opening * 0.48;
      shutterWorld.crank.rotation.y = shutter.opening * 1.8;
      shutterWorld.setKeeper(shutter.secured, dt, rattle);
      shutterWorld.footholdMeshes.forEach((step, i) => {
        const { visual, target, scale } = step;
        visual.visible = shutter.grown > i;
        visual.scale.setScalar(scale * leafScale(shutter, i));
        target.visible = shutter.grown === i;
      });
      shutterWorld.bean.visible = shutter.planted > 0;
      shutterWorld.marks.forEach((mark) => (mark.visible = !shutter.won));
      const opening = shutter.won ? (reel === 'dawn' ? T.MathUtils.smoothstep(filmTime, 0.42, 3.45) : 1) : 0;
      shutterWorld.shellParts.forEach((half, i) => {
        const side = i ? 1 : -1;
        half.rotation.z = -side * opening * 0.73;
        half.position.x = side * opening * 0.023;
      });
      shutterWorld.shoot.scale.setScalar(0.035 + opening * 0.965);
      shutterWorld.sprouts.forEach((leaf) => {
        leaf.visible = shutter.planted > 0;
        const growth = shutter.won
          ? reel === 'dawn'
            ? Math.max(0.001, T.MathUtils.smoothstep(filmTime, 3.05, 8.4))
            : 0.96
          : 0.001;
        leaf.scale.setScalar(growth);
      });
    }
    seedRing.visible = state.growth < 1;
    fanRing.visible = !state.latched;
    latchRing.visible = state.growth === 1 && !state.latched;
    exitRing.visible = state.latched;
    latchLight.material.color.setHex(state.latched ? 0xabe18e : 0xf3ac65);
    vine.visible = state.growth > 0.005;
    if (vine.visible) {
      branchTip.position.copy(asVector(vinePoint(state, 0.98)));
      branchTip.rotation.z = 0.6 - state.bend;
      stems.forEach((stem, i) => {
        const a = asVector(vinePoint(state, i / stems.length));
        const b = asVector(vinePoint(state, (i + 1) / stems.length));
        const direction = b.clone().sub(a);
        stem.position.copy(a).lerp(b, 0.5);
        stem.quaternion.setFromUnitVectors(up, direction.clone().normalize());
        stem.scale.set(1.12, direction.length() + 0.055, stemWidthScale);
      });
      const transform = new T.Object3D();
      for (let strand = 0; strand < 3; strand++) {
        let last = new T.Vector3();
        for (let j = 0; j <= 36; j++) {
          const t = j / 36,
            angle = t * 24 + (strand * Math.PI * 2) / 3;
          const point = asVector(vinePoint(state, t));
          const curl = (0.075 + 0.095 * state.growth) * Math.sin(angle);
          point.x -= curl * (1 - state.bend);
          point.y += curl * state.bend;
          point.z += Math.cos(angle) * 0.29;
          if (j > 0) {
            const delta = point.clone().sub(last);
            transform.position.copy(last).lerp(point, 0.5);
            transform.quaternion.setFromUnitVectors(up, delta.clone().normalize());
            transform.scale.set(1, delta.length() + 0.045, 1);
            transform.updateMatrix();
            twist.setMatrixAt(strand * 36 + j - 1, transform.matrix);
          }
          last = point;
        }
      }
      twist.instanceMatrix.needsUpdate = true;
      leaves.forEach((leaf, i) => {
        const index = (i + 2) / (leaves.length + 2);
        const point = vinePoint(state, index);
        const side = i % 2 ? 1 : -1;
        leaf.position.set(
          point.x + (1 - state.bend) * side * 0.21,
          point.y,
          point.z + side * 0.24,
        );
        openBridgeLeaf(leaf, index, side, state.growth, usingBridge ? rotorSpeed / 27 : 0, seconds);
      });
    }
    gusts.forEach((puff, i) => {
      puff.visible = state.blowing;
      if (!state.blowing) return;
      const t = (seconds * 1.45 + i * 0.079) % 1;
      puff.position.set(
        state.fan.x + 0.36 + t * 2.4,
        0.61 + 0.46 * t + Math.sin(i * 1.2 + seconds * 8) * 0.16,
        state.fan.z * (1 - t) + Math.cos(i * 1.7) * 0.23,
      );
    });
  }
  return {
    actors,
    deliveryView: fourthFloor(surfaces, actors),
    railWorld,
    shutterWorld,
    passageView,
    stageDetails,
    neighborhoodWeather,
    skyOrigin,
    animate,
  };
}
