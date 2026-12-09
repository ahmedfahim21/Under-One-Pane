import { meshBounds } from './orbit.ts';
import * as T from 'three';
import { copyRig, moveRig, type Gardener } from './actors.ts';
import type { RoofKit, RoofModels } from './roof-kit.ts';

export function machineSet(scene: T.Scene, kit: RoofKit, models: RoofModels, gardeners: Gardener[]) {
  const { mats: m, box, group, drum, oval } = kit;
  const root = group(scene);
  root.visible = false;
  const actors = gardeners.map((g) => copyRig(g, root));
  const fixed: T.Object3D[] = [],
    moving: T.Object3D[] = [];
  let fixedSolids: ReturnType<typeof meshBounds>[] | undefined;
  function block<TPart extends T.Object3D>(part: TPart, dynamic = false) {
    (dynamic ? moving : fixed).push(part);
    return part;
  }
  function pose(
    i: number,
    x: number,
    y: number,
    z: number,
    facing: number,
    working: boolean,
    t: number,
    dt: number,
    vertical = 0,
    climbing = false,
    relativeSpeed?: number,
  ) {
    const actor = actors[i];
    moveRig(
      actor,
      { x, y, z, facing, moving: true, velocity: vertical },
      t,
      working,
      dt,
      climbing,
      relativeSpeed,
    );
    actor.shadow.visible = vertical === 0 && !climbing;
    actor.shadow.position.set(x, y + 0.013, z);
    return actor;
  }
  function tag(title: string, x: number, y: number, z: number, width = 1.55) {
    const el = kit.label(root);
    const compact = title.length === 1;
    kit.letter(el, title, compact);
    el.position.set(x, y, z);
    el.scale.set(compact ? width * 0.72 : width, compact ? width * 0.72 : width * 0.25, 1);
    return el;
  }
  function prop(
    name: keyof RoofModels,
    x: number,
    y: number,
    z: number,
    scale: number,
    yaw = 0,
    parent: T.Object3D = root,
  ) {
    const part = models[name].clone(true);
    part.scale.multiplyScalar(scale);
    part.position.set(x, y, z);
    part.rotation.y = yaw;
    parent.add(part);
    return block(part, parent !== root);
  }
  function beam(
    parent: T.Object3D,
    material: T.Material,
    a: number[],
    b: number[],
    width: number,
    depth = width,
  ) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b),
      direction = end.clone().sub(start);
    const bar = box(parent, material, 0, 0, 0, width, direction.length(), depth);
    bar.position.copy(start).lerp(end, 0.5);
    bar.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), direction.normalize());
    return bar;
  }
  // An iron-framed parapet with a slate cap, bolted uprights and exposed floor joists.
  function roof(width: number, depth: number) {
    box(root, m.brick, 0, -2.06, 0, width, 3.7, depth);
    box(root, m.iron, 0, -0.16, 0, width + 0.18, 0.23, depth + 0.16);
    box(root, m.wood, 0, -0.058, 0, width, 0.115, depth);
    for (let x = -width / 2 + 0.32; x < width / 2; x += 1.55) {
      box(root, m.copper, x, -0.34, depth / 2 + 0.06, 0.16, 0.58, 0.2);
      oval(root, m.paper, x, -0.35, depth / 2 + 0.17, 0.038, 0.038, 0.03);
    }
    for (const x of [-width / 2 + 0.2, width / 2 - 0.2]) {
      box(root, m.iron, x, 0.51, -depth / 2, 0.105, 1.05, 0.1);
      drum(root, m.copper, x, 1.06, -depth / 2, 0.09, 0.08);
    }
    box(root, m.copper, 0, 0.91, -depth / 2, width, 0.065, 0.075);
  }
  return {
    ...kit,
    root,
    pose,
    tag,
    prop,
    beam,
    roof,
    block,
    cameraSolids: () => (fixedSolids ??= fixed.map(meshBounds)).concat(moving.map(meshBounds)),
  };
}
export type MachineSet = ReturnType<typeof machineSet>;
export type Shot = [x: number, y: number, z: number, range: number, rise: number, offset: number];
