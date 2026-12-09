import * as T from 'three';
import type { Look } from '../input/look.ts';
import type { Fieldwork } from '../campaign/expeditions/fieldwork.ts';
import { junctions, otherEnd, sidings } from '../campaign/expeditions/rail-grid.ts';
import type { Solid } from '../core/solid.ts';
import { followBoom, orbit } from './orbit.ts';

// The driver reads the rail ahead. The linesperson stays close enough to see the shoe.
// A held chart uses the same world geometry, so its stripe and junctions cannot drift.
export function fieldCamera() {
  const focus = new T.Vector3(),
    passenger = new T.Vector3(),
    destination = new T.Vector3(),
    atlas = new T.Vector3(),
    chartEye = new T.Vector3();
  const resolve = followBoom();
  let map = 0;
  let railYaw: number | undefined;
  return (
    cam: T.PerspectiveCamera,
    chapter: 'bridge' | 'cart' | 'shutter',
    f: Fieldwork,
    seat: number,
    point: { x: number; y: number; z: number; riders?: readonly T.Vector3[] },
    view: Look | undefined,
    dt: number,
    solids?: readonly Solid[],
  ) => {
    map = T.MathUtils.damp(map, view?.chart ? 1 : 0, 6, dt);
    cam.layers.set(0);
    cam.layers.enable(map > 0.5 ? 1 : 2);
    const aspect = cam.aspect;
    if (chapter === 'bridge') {
      const s = f.moth,
        lookAhead = (seat ? 0.36 : 0.24) * s.speed;
      focus.set(s.x + Math.sin(s.heading) * lookAhead, Math.max(1.4, point.y * .78), s.z + Math.cos(s.heading) * lookAhead);
      const framing = Math.max(1, 0.78 / aspect);
      destination
        .copy(focus)
        .add(new T.Vector3(seat ? 1.4 : -0.6, (seat ? 6.3 : 9.6) * framing, (seat ? 9.3 : 9) * framing));
      atlas.set(0, 0, 0);
      chartEye.set(0, Math.max(84, 92 / aspect), 9);
    } else if (chapter === 'cart') {
      const rail = f.rail,
        edge = rail.edge < 0 ? sidings(rail.node)[rail.choice] : rail.edge;
      const [x, z] = junctions[otherEnd(edge, rail.node)];
      const [sourceX, sourceZ] = junctions[rail.node];
      const heading = Math.atan2(x - sourceX, z - sourceZ);
      railYaw ??= heading;
      const turn = Math.atan2(Math.sin(heading - railYaw), Math.cos(heading - railYaw));
      railYaw += turn * (1 - Math.exp(-5 * dt));
      const fx = Math.sin(railYaw),
        fz = Math.cos(railYaw);
      const lead = Math.min(Math.hypot(x - point.x, z - point.z) * 0.24, seat ? 2.3 : 0.9);
      focus.set(point.x + fx * lead, 0.8, point.z + fz * lead);
      const height = seat ? 6.6 : 3.45,
        range = (seat ? 9.2 : 6.7) * Math.max(0.9, 0.73 / aspect);
      // Stay on the passenger's own running board side around either end of a rail.
      const side = seat ? 0.65 : -0.87,
        behind = seat ? -0.8 : -0.49;
      destination.set(
        focus.x + range * (side * fz + behind * fx),
        focus.y + height,
        focus.z + range * (-side * fx + behind * fz),
      );
      atlas.set(-6, 0, 9);
      chartEye.set(-6, Math.max(86, 115 / aspect), 19);
    } else {
      railYaw = undefined;
      const s = f.dive;
      if (seat) focus.set(s.bell * 0.71 + point.x * 0.29, -s.depth * 0.71 + point.y * 0.29, 1.5);
      else focus.set(point.x, point.y, point.z);
      const range = (seat ? 16 : 9.8) * Math.max(0.93, 0.83 / aspect);
      destination.copy(focus).add(new T.Vector3(seat ? 2.75 : -2.25, seat ? 1.35 : 0.85, range));
      atlas.set(0, -26, 0);
      chartEye.set(0, -25, Math.max(84, 122 / aspect));
    }
    cam.up.set(0, 1, 0);
    cam.position.copy(destination);
    orbit(cam, focus.x, focus.y, focus.z, view);
    if (solids?.length) {
      const rider = point.riders?.[seat];
      passenger.copy(rider || focus);
      if (rider) passenger.y += 0.73;
      resolve(cam, passenger, solids, dt);
    }
    cam.position.lerp(chartEye, map);
    focus.lerp(atlas, map);
    cam.lookAt(focus);
  };
}
