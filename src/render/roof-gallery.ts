import { liveGrafts } from './live-graft.ts';
import * as T from 'three';
import {
  activeDeck,
  roofHalfDepth,
  roofSignal,
  deckUnderBoots,
  fractureTime,
  glassReset,
  deckAt,
  decks,
  work,
  type Deck,
  type Expedition,
} from '../campaign/rooftops/traversal.ts';
import { type District } from '../campaign/rooftops/work-orders.ts';
import { copyRig, moveRig, type Gardener } from './actors.ts';
import type { RoofKit, RoofModels } from './roof-kit.ts';

export function roofGallery(world: T.Scene, kit: RoofKit, models: RoofModels, gardeners: Gardener[]) {
  const { mats: m, box, oval, drum, group } = kit,
    root = group(world);
  const updateGrafts = liveGrafts(root, kit);
  const districtWorks = group(root);
  let landmarkRoute = '';
  const wheels: T.Object3D[] = [];
  function updateWorks(chapter: District, e: Expedition) {
    const route = chapter + e.stage;
    if (route !== landmarkRoute) {
      landmarkRoute = route;
      districtWorks.clear();
      wheels.length = 0;
      const list = decks(chapter, e.stage, 1),
        stations = list.filter((d) => d.belay);
      const key = { bridge: 'fernery', cart: 'derrick', shutter: 'regulator' } as const;
      stations
        .filter((_, i) => i % 3 === 0 || i === stations.length - 1)
        .forEach((d, i) => {
          const building = models[key[chapter]].clone(true);
          const size = i % 3 === 1 ? 0.88 : 1.1;
          building.scale.multiplyScalar(size);
          building.position.set(d.x + 4, d.y - 5.65 * size, -15 - (i % 2) * 4);
          building.rotation.y = i % 2 ? -0.21 : 0.13;
          districtWorks.add(building);
          const wheel = building.getObjectByName('Governor');
          if (!wheel) throw new Error('Missing governor in ' + key[chapter]);
          wheels.push(wheel);
        });
    }
    wheels.forEach((wheel, i) => {
      wheel.rotation.z = e.elapsed * 0.19 + e.drives[i % 2] * 1.8;
    });
  }
  // The arched GLB lies in the YZ plane. Mount it on the approach face of each
  // greenhouse pier, with its lantern seated on the bracket above the arch.
  const pierWindow = new T.Group();
  const pane = models.pane.clone(true);
  pane.scale.multiplyScalar(0.62);
  pierWindow.add(pane);
  const bracket = box(pierWindow, m.copper, -0.19, 1.49, 0, 0.4, 0.06, 0.48);
  const lantern = models.lantern.clone(true);
  lantern.scale.multiplyScalar(0.74);
  lantern.position.set(bracket.position.x, bracket.position.y + bracket.scale.y / 2, 0);
  pierWindow.add(lantern);
  function platform(side: number) {
    const base = group(root),
      surface = group(base),
      construction = group(base),
      fitting = group(surface);
    const top = box(surface, m.wood, 0, -0.09, 0, 2.4, 0.18, roofHalfDepth * 2);
    box(surface, m.copper, 0, -0.14, roofHalfDepth - 0.03, 2.4, 0.08, 0.055);
    for (const x of [-0.72, 0.72]) box(surface, m.iron, x, -0.44, 0, 0.11, 0.68, 1.65).rotation.z = x * 0.42;
    const joist = box(surface, m.iron, 0, -0.3, 1.19, 2.31, 0.14, 0.12);
    box(surface, m.copper, 0, -0.37, 1.19, 2.38, 0.04, 0.17);
    for (const end of [-1, 1]) {
      const diagonal = box(surface, m.iron, end * 0.57, -0.59, 0.96, 1.25, 0.075, 0.1);
      diagonal.rotation.z = end * 0.38;
      box(surface, m.copper, end * 1.03, -0.28, 1.28, 0.09, 0.09, 0.05);
    }
    const tower = box(construction, m.brick, 0, -4.15, -0.28, 2.9, 7.6, 1.65);
    let glazing: T.Object3D | undefined;
    box(construction, m.iron, 0, -0.51, 0, 3.2, 0.16, 2.1);
    const back = box(construction, m.blue, 0, -2.1, 0.59, 0.84, 1.1, 0.06);
    for (const x of [-0.44, 0.44]) box(construction, m.copper, x, -2.1, 0.64, 0.05, 1.17, 0.08);
    box(construction, m.copper, 0, -2.1, 0.65, 0.9, 0.042, 0.06);
    const ledge = group(surface);
    for (let j = 0; j < 5; j++) {
      const leaf = oval(ledge, m.leaf, (j - 2) * 0.32, -0.035, 0, 0.44, 0.12, 0.84);
      leaf.rotation.y = (j - 2) * 0.18;
    }
    const gear = group(fitting);
    gear.position.y = -0.112;
    drum(gear, m.copper, 0, 0.03, 0, 0.35, 0.08);
    for (let i = 0; i < 4; i++)
      box(gear, m.paper, 0, 0.1, 0, 0.58, 0.042, 0.07).rotation.y = (i * Math.PI) / 4;
    const signal = group(base);
    signal.name = 'Deck signal';
    signal.position.z = roofSignal.z;
    const globeRadiusY = 0.16;
    const globeBottom = roofSignal.height - 2 * globeRadiusY;
    drum(signal, m.iron, 0, 0.025, 0, 0.105, 0.05);
    drum(signal, m.iron, 0, globeBottom / 2, 0, 0.034, globeBottom);
    drum(signal, m.copper, 0, globeBottom, 0, 0.079, 0.056);
    oval(signal, side ? m.blue : m.copper, 0, globeBottom + globeRadiusY, 0, 0.14, globeRadiusY, 0.14);
    const shards = Array.from({ length: 5 }, (_, i) => {
      const shard = new T.Mesh(new T.CylinderGeometry(0.59, 0.57, 0.09, 3), m.water);
      base.add(shard);
      shard.scale.z = 1.58;
      shard.rotation.y = i * 1.23;
      shard.visible = false;
      return shard;
    });
    const crack = box(surface, m.dark, 0.12, 0.014, 0.22, 0.05, 0.01, 1.22);
    crack.rotation.y = 0.48;
    function update(d: Deck, index: number, chapter: District, e: Expedition) {
      const runner = e.people[side];
      const pos = deckAt(d, index, e.clock, e.drives[side], runner.ground === index ? runner.wear : 0);
      const z = side ? -3.05 : 3.05;
      base.position.set(pos.x, pos.y, z);
      const open = activeDeck(d, e.support[side]);
      surface.rotation.z =
        open && runner.ground === index
          ? 0
          : T.MathUtils.lerp(surface.rotation.z, open ? 0 : d.kind === 'l' ? 1.18 : -1.18, 0.3);
      const when = runner.broken[index];
      const age = when === undefined ? -1 : e.clock - when;
      surface.visible = age < 0;
      const load = d.kind === 'b' && runner.ground === index ? runner.wear / fractureTime(chapter) : 0;
      surface.position.y = open ? 0 : -0.52;
      crack.rotation.z = 0.012 * load * Math.sin(e.clock * 36);
      crack.scale.z = 1.22 + load * 0.77;
      shards.forEach((shard, k) => {
        shard.visible = d.kind === 'b' && age >= 0 && age < glassReset * 0.53;
        if (!shard.visible) return;
        shard.position.set(
          (k - 2) * d.w * 0.34 + Math.sin(k * 4) * age * 0.36,
          -0.06 - age * age * (3.5 + k * 0.18),
          ((k % 2) - 0.5) * 1.24,
        );
        shard.rotation.z = age * (k % 2 ? 1 : -1) * (1.25 + k * 0.2);
      });
      surface.scale.x = d.w / 1.2;
      construction.visible = d.belay;
      if (d.belay && chapter === 'bridge' && !glazing) {
        glazing = pierWindow.clone(true);
        glazing.position.set(tower.position.x - tower.scale.x / 2, -3.1, tower.position.z);
        construction.add(glazing);
      }
      if (glazing) glazing.visible = chapter === 'bridge';
      back.visible = d.belay;
      tower.material = chapter === 'shutter' ? m.iron : m.brick;
      joist.visible = d.kind !== 'b';
      top.material =
        d.kind === 'b'
            ? m.water
            : d.kind === 'm'
              ? m.iron
              : d.kind === 'v'
                ? m.copper
                : m.wood;
      crack.visible = d.kind === 'b';
      gear.visible = ['s', 'm', 'v'].includes(d.kind);
      gear.rotation.y = e.clock * (d.kind === 'm' ? 2 : 1.1);
      ledge.visible = chapter === 'bridge' && (d.kind === 'h' || d.kind === 's' || d.kind === 'l');
      signal.visible = d.belay || d.kind === 'h' || d.kind === 'l';
    }
    return { base, update, shown: false };
  }
  const slots = [0, 1].map((side) => Array.from({ length: 11 }, () => platform(side)));
  const actors = gardeners.map((actor) => copyRig(actor, root));
  const shadowOnDeck = [false, false];
  for (const actor of actors) actor.shadow.material = actor.shadow.material.clone();
  const lastDescent = [0, 0],
    landingLoad = [0, 0],
    lastContact = [-1, -1],
    lastFalls = [0, 0];
  let previousRoute = '';
  let greenhouseGallery = false;
  function update(chapter: District, e: Expedition, dt: number) {
    greenhouseGallery = chapter === 'bridge';
    const route = chapter + e.stage;
    const entering = route !== previousRoute;
    previousRoute = route;
    const job = work(chapter, e.stage);
    updateWorks(chapter, e);
    const mirror = job?.kind === 'prism';
    updateGrafts.update(e.mirror, e.clock, mirror ? decks(chapter, e.stage, 0) : undefined);
    for (let side = 0; side < 2; side++) {
      const p = e.people[side],
        list = decks(chapter, e.stage, side);
      const near = list.findIndex((d) => d.x + d.w >= p.x);
      const start = Math.max(0, near - 5);
      slots[side].forEach((slot, j) => {
        const i = start + j;
        slot.shown = i < list.length && (!mirror || i % 2 === 0);
        slot.base.visible = slot.shown;
        if (slot.shown) slot.update(list[i], i, chapter, e);
      });
      const actor = actors[side];
      const z = (side ? -3.05 : 3.05) + p.z;
      moveRig(
        actor,
        { x: p.x, y: p.y, z, facing: p.heading, moving: p.moving, velocity: p.vy },
        e.elapsed,
        e.support[1 - side] !== 0,
        dt,
        false,
        p.ground < 0 ? 0 : undefined,
        p.ground < 0,
      );
      if (greenhouseGallery) {
        actor.body.scale.y = 1;
        actor.shadow.visible = p.ground >= 0;
        actor.shadow.scale.set(1, 0.76, 1);
        actor.shadow.material.opacity = 0.34;
        actor.shadow.position.set(p.x, p.y + 0.012, z);
      } else {
        const landed = !entering && p.falls === lastFalls[side] && lastContact[side] < 0 && p.ground >= 0;
        landingLoad[side] = landed
          ? Math.min(0.085, lastDescent[side] * 0.012)
          : entering || p.ground < 0
            ? 0
            : landingLoad[side] * Math.exp(-13 * dt);
        actor.body.scale.y = 1 - landingLoad[side];
        if (p.ground < 0) actor.airborne.value = Math.max(0.55, actor.airborne.value);
        lastDescent[side] = Math.max(0, -p.vy);
        lastFalls[side] = p.falls;
        lastContact[side] = p.ground;
        const below = deckUnderBoots(list, p, e.clock, e.drives[side], e.support[side]);
        actor.shadow.visible = !!below;
        if (below) {
          const gap = Math.max(0, p.y - below.y),
            radius = 0.29 + gap * 0.028;
          const shadowX = T.MathUtils.clamp(p.x, below.x - below.w + radius, below.x + below.w - radius);
          const shadowZ = T.MathUtils.clamp(p.z, -roofHalfDepth + radius, roofHalfDepth - radius);
          actor.shadow.position.set(shadowX, below.y + 0.012, z - p.z + shadowZ);
          actor.shadow.scale.set(radius / 0.34, (0.76 * radius) / 0.34, 1);
          actor.shadow.material.opacity = 0.34 / (1 + 1.15 * gap);
        }
      }
      shadowOnDeck[side] = actor.shadow.visible;
    }
  }
  function face(side: number, cameraZ: number, hideForeground = true) {
    slots.forEach((row, index) => {
      const lane = index ? -3.05 : 3.05;
      const foreground =
        index !== side && (index ? cameraZ < lane + roofHalfDepth : cameraZ > lane - roofHalfDepth);
      updateGrafts.showLane(index, !(hideForeground && foreground));
      for (const slot of row) slot.base.visible = slot.shown && !(hideForeground && foreground);
      actors[index].shadow.visible = row.some((slot) => slot.base.visible) && shadowOnDeck[index];
    });
  }
  return { root, update, face };
}
