import { splitPane, type GardenerId } from '../input/seats.ts';
import type { Solid } from '../core/solid.ts';
import { isRoom, type RoomKind, type MachineRoom } from '../campaign/rooftops/machine-room.ts';
import { machineSet, type Shot } from './machine-set.ts';
import { cableExchange, windingHouse, couplingForge } from './freight-machines.ts';
import { headerTanks, stormCarillon, lanternIris } from './storm-machines.ts';
import { fieldCamera } from './field-camera.ts';
import { fieldTake, type FieldScene } from '../campaign/expeditions/field-scenes.ts';
import { type Gardener } from './actors.ts';
import { orbit, followBoom, roofCameraHeight } from './orbit.ts';
import type { Look } from '../input/look.ts';
import { pearWallView } from './pear-wall.ts';
import { pollinatorFerryView } from './pollinator-ferry.ts';
import * as T from 'three';
import { roofSolids, graftFloor, decks, work, type Expedition } from '../campaign/rooftops/traversal.ts';
import type { District } from '../campaign/rooftops/work-orders.ts';
import { musicRoll } from '../ui/music-roll.ts';
import { fieldworkView } from './fieldwork.ts';
import { neighborhood } from './neighborhood.ts';
import { roofGallery } from './roof-gallery.ts';
import { roofKit, type RoofModels } from './roof-kit.ts';
import type { Surfaces } from './surfaces.ts';
import { markerLayer } from './seat-marker.ts';
import { kicked } from './lens.ts';

export function districtView(models: RoofModels, surfaces: Surfaces, gardeners: Gardener[]) {
  const scene = new T.Scene(),
    kit = roofKit(surfaces);
  scene.environment = surfaces.sky;
  scene.environmentIntensity = 0.46;
  scene.add(new T.HemisphereLight(0xd5e4eb, 0x766554, 1.72));
  const key = new T.DirectionalLight(0xffdeb9, 2.15);
  key.position.set(-5, 9, 4);
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 0.3, far: 55 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.014;
  key.shadow.bias = -0.0002;
  key.shadow.autoUpdate = false;
  scene.add(key, key.target);
  const skyline = neighborhood(scene, surfaces, true),
    camera = new T.PerspectiveCamera(42, 1, 0.08, 220);
  const backdrop = scene.children.filter((child) => !(child instanceof T.Light));
  const gallery = roofGallery(scene, kit, models, gardeners),
    field = fieldworkView(scene, kit, models, gardeners),
    origin = new T.Vector3();
  const builders = {
    orchard: pearWallView,
    ferry: (set: ReturnType<typeof machineSet>) => pollinatorFerryView(set, surfaces),
    points: cableExchange,
    gears: windingHouse,
    coupler: couplingForge,
    locks: headerTanks,
    bells: stormCarillon,
    iris: lanternIris,
  };
  const rooms = new Map<
    RoomKind,
    { root: T.Group; cameraSolids: () => Solid[]; update: (r: MachineRoom, t: number, dt: number) => Shot[] }
  >();
  let activeRoom: RoomKind | undefined;
  function roomViews(kind: RoomKind | undefined, e: Expedition, dt: number) {
    if (activeRoom && activeRoom !== kind) rooms.get(activeRoom)!.root.visible = false;
    if (activeRoom !== kind) {
      key.castShadow = !!kind;
      key.target.position.set(0, 0, kind === 'iris' ? -8 : 0);
      key.position.set(-10, 18, 8).add(key.target.position);
    }
    activeRoom = kind;
    if (!kind) return;
    let room = rooms.get(kind);
    if (!room) {
      const set = machineSet(scene, kit, models, gardeners);
      room = { root: set.root, cameraSolids: set.cameraSolids, update: builders[kind](set) };
      set.root.traverse((part) => {
        if (!(part instanceof T.Mesh)) return;
        const materials = Array.isArray(part.material) ? part.material : [part.material];
        if (materials.every((material) => material.transparent)) return;
        part.castShadow = part.receiveShadow = true;
      });
      rooms.set(kind, room);
    }
    // The same shadow map serves both seats until the mechanisms move next frame.
    key.shadow.needsUpdate = true;
    room.root.visible = true;
    return room.update(e.room, e.clock, dt);
  }
  const fieldCameras = [fieldCamera(), fieldCamera()];
  const booms = [followBoom(), followBoom()];
  const heights = [roofCameraHeight(), roofCameraHeight()];
  const stationBooms = [followBoom(), followBoom()];
  const centers = [NaN, NaN],
    aim = new T.Vector3();
  let lastStage = -1;
  const score = musicRoll();
  const roofMist = new T.FogExp2(0x8c999e, 0.022);
  const fieldSunOffset = new T.Vector3(-12, 17, -7);
  const yardMist = new T.FogExp2(0x566167, 0.0085);
  const fieldGround = {
    bridge: new T.Color(0x455351),
    cart: new T.Color(0x454947),
    shutter: new T.Color(0x273e46),
  };
  function draw(
    c: District,
    e: Expedition,
    renderer: T.WebGLRenderer,
    w: number,
    h: number,
    dt: number,
    film = false,
    views?: Look[],
    sequence?: FieldScene,
    sceneTime = 0,
    leftGardener: GardenerId = 0,
  ) {
    const outside = !!sequence || e.stage === 7;
    const job = work(c, e.stage);
    const room = !outside && job && isRoom(job.kind) ? job.kind : undefined;
    const seats = roomViews(room, e, dt);
    const roomSolids = room && c !== 'bridge' ? rooms.get(room)!.cameraSolids() : undefined;
    if (outside && e.field.music.active) {
      score.draw(e.field.music);
    } else score.hide();
    backdrop.forEach((o) => (o.visible = !outside || e.field.music.active || c === 'cart' || c === 'bridge'));
    scene.fog = outside ? (c === 'shutter' ? null : yardMist) : roofMist;
    scene.background = outside ? fieldGround[c] : null;
    gallery.root.visible = !outside && !room;
    const point = outside ? field.update(c, e.field, dt, sequence, sceneTime) : null;
    if (!room) {
      const wasLit = key.castShadow;
      key.castShadow = !!point && (c === 'bridge' || c === 'cart');
      if (key.castShadow && point) {
        key.target.position.set(point.x, 0, point.z);
        key.position.copy(key.target.position).add(fieldSunOffset);
        key.shadow.needsUpdate = true;
      } else if (wasLit) {
        key.target.position.set(0, 0, 0);
        key.position.set(-10, 18, 8);
      }
    }
    if (!outside) {
      field.hide();
      if (!room) gallery.update(c, e, dt);
      if (e.stage !== lastStage) {
        centers.fill(NaN);
        lastStage = e.stage;
      }
    }
    for (let i = 0; i < (film ? 1 : 2); i++) {
      const p = e.people[i];
      const { x, width } = splitPane(w, i, leftGardener, film);
      camera.aspect = width / h;
      camera.layers.set(0);
      if (sequence) {
        if (c === 'cart') camera.layers.enable(2);
        const { shot, t } = fieldTake(sequence, sceneTime);
        const ease = t * t * (3 - 2 * t);
        camera.up.set(0, 1, 0);
        camera.position.fromArray(shot.from).lerp(aim.fromArray(shot.to), ease);
        camera.lookAt(...shot.aim);
        origin.copy(camera.position);
      } else if (seats) {
        const [cx, cy, cz, range, rise, offset] = seats[i];
        const zoom = Math.max(1, 0.89 / camera.aspect);
        camera.up.set(0, 1, 0);
        camera.position.set(cx + offset, cy + rise * zoom, cz + range * zoom);
        orbit(camera, cx, cy, cz, views?.[i]);
        origin.set(cx, cy, cz);
        if (roomSolids) stationBooms[i](camera, origin, roomSolids, dt);
      } else if (job?.kind === 'prism' && e.mirror.grown < 3 && p.ground === 2 * e.mirror.grown) {
        const base = decks(c, e.stage, i)[p.ground],
          x = base.x + T.MathUtils.clamp((p.x - base.x) * 0.36, -0.6, 0.6);
        camera.up.set(0, 1, 0);
        const z = i ? -2.65 : 0.68;
        camera.position.set(x + (i ? 2.1 : 2.75), base.y + (i ? 2.54 : 3.85), z + (i ? 4.2 : 6.92));
        orbit(camera, x, base.y + 0.83, z, views?.[i]);
        gallery.face(i, camera.position.z);
        origin.set(x, 0, 0);
      } else if (point) {
        if (c === 'shutter' && e.field.music.active) {
          const x = i ? 4.5 : -4.5;
          camera.up.set(0, 1, 0);
          camera.position.set(x + 0.42, 3.8, Math.max(10.3, 10 / camera.aspect));
          camera.lookAt(x, 2.65, 0);
        } else {
          fieldCameras[i](
            camera,
            c,
            e.field,
            i,
            point,
            views?.[i],
            dt,
            c === 'cart' ? field.yardSolids : c === 'shutter' ? field.cisternSolids : undefined,
          );
        }
        origin.set(camera.position.x, camera.position.y, camera.position.z);
      } else {
        camera.up.set(0, 1, 0);
        const lane = i ? -3.05 : 3.05,
          z = lane + p.z;
        const y = c === 'bridge' ? p.y : heights[i](p, dt, !Number.isFinite(centers[i]));
        const lead = p.x + Math.sin(p.heading) * 0.44;
        centers[i] =
          !Number.isFinite(centers[i]) || Math.abs(centers[i] - lead) > 4
            ? lead
            : T.MathUtils.damp(centers[i], lead, 7, dt);
        const range = camera.aspect < 0.72 ? 8.3 : 5.9;
        camera.position.set(centers[i] - 0.55, y + 2.55, z + range);
        orbit(camera, p.x, y + 0.68, z, film ? undefined : views?.[i]);
        // The camera height lags a rising gardener. Keep the collision probe above their boots.
        aim.set(p.x, Math.max(p.y + 0.68, y + 0.68), z);
        const layout = decks(c, e.stage, i);
        const obstacles = roofSolids(
          job?.kind === 'prism' ? graftFloor(layout, e.mirror, e.clock) : layout,
          p.x,
          e.clock,
          e.drives[i],
          e.support[i],
          12,
          p.broken,
          p,
          lane,
        );
        const other = 1 - i,
          partner = e.people[other];
        if (c !== 'bridge')
          obstacles.push(
            ...roofSolids(
              decks(c, e.stage, other),
              p.x,
              e.clock,
              e.drives[other],
              e.support[other],
              12,
              partner.broken,
              partner,
              -lane,
            ),
          );
        booms[i](camera, aim, obstacles, dt);
        gallery.face(i, camera.position.z, c === 'bridge');
        origin.set(p.x, p.y, 0);
      }
      skyline(e.elapsed + sceneTime, origin, e.people[i].x, false, dt, outside ? c : undefined);
      camera.layers.disable(markerLayer(1 - i));
      if (film || sequence) camera.layers.disable(markerLayer(i));
      else camera.layers.enable(markerLayer(i));
      camera.fov = kicked(42);
      camera.updateProjectionMatrix();
      renderer.setViewport(x, 0, width, h);
      renderer.setScissor(x, 0, width, h);
      renderer.render(scene, camera);
    }
  }
  return {
    draw,
    hide: () => {
      score.hide();
    },
  };
}
