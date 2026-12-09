import { cameraFraction } from '../core/collision.ts';
import { box, type Solid } from '../core/solid.ts';
import * as T from 'three';
import type { Look } from '../input/look.ts';
const boom = new T.Vector3();
const target = new T.Vector3();
const angles = new T.Spherical();
export function orbit(camera: T.PerspectiveCamera, x: number, y: number, z: number, view?: Look) {
  target.set(x, y, z);
  if (view && (view.yaw || view.pitch)) {
    angles.setFromVector3(boom.copy(camera.position).sub(target));
    angles.theta += view.yaw;
    angles.phi = T.MathUtils.clamp(angles.phi - view.pitch, 0.05, Math.PI / 2 - 0.04);
    camera.position.copy(target).add(boom.setFromSpherical(angles));
  }
  camera.lookAt(target);
}

// Keep the landing in frame as the gardener rises, then settle onto the new deck.
export function roofCameraHeight() {
  let height = NaN,
    takeoff = 0,
    falls = -1;
  return (p: { y: number; ground: number; falls: number }, dt: number, reset = false) => {
    if (reset || falls !== p.falls || !Number.isFinite(height)) {
      takeoff = height = p.y;
      falls = p.falls;
    }
    if (p.ground >= 0) takeoff = p.y;
    const rise = p.y - takeoff;
    const desired = p.ground >= 0 ? p.y : takeoff + rise * (rise > 0 ? 0.3 : 0.6);
    height = T.MathUtils.damp(height, desired, p.ground >= 0 ? 11 : 7, dt);
    height = T.MathUtils.clamp(height, p.y - (p.ground >= 0 ? 0.4 : 1.33), p.y + 0.82);
    return height;
  };
}

// A straight retracting boom can end inside the backpack when a low wagon is immediately
// behind a gardener. Lift the boom over the obstruction while preserving the player's yaw.
export function followBoom() {
  const probe = new T.Vector3(),
    offset = new T.Vector3();
  const spherical = new T.Spherical();
  let elevation = 0,
    range = Infinity;
  return function resolve(
    camera: T.PerspectiveCamera,
    focus: T.Vector3,
    solids: readonly Solid[],
    dt: number,
    lane = 0,
  ) {
    offset.copy(camera.position).sub(focus);
    spherical.setFromVector3(offset);
    const length = spherical.radius;
    if (!length) return;
    const pitch = Math.PI / 2 - spherical.phi;
    const eye = { x: focus.x, y: focus.y, z: focus.z - lane };
    function clearance(lift: number) {
      spherical.phi = Math.max(0.08, Math.PI / 2 - pitch - lift);
      probe.setFromSpherical(spherical).add(focus);
      return length * cameraFraction(solids, eye, { x: probe.x, y: probe.y, z: probe.z - lane });
    }
    const comfortable = Math.min(length, 3.65);
    let lift = 0;
    let best = clearance(0);
    if (best < comfortable) {
      for (let angle = 0.12; angle < Math.PI / 2 - pitch; angle += 0.12) {
        const reach = clearance(angle);
        if (reach > best + 0.025) {
          best = reach;
          lift = angle;
        }
        if (best >= comfortable) break;
      }
    }
    elevation = lift >= elevation ? lift : T.MathUtils.damp(elevation, lift, 5, dt);
    const safe = clearance(elevation);
    range = safe < range ? safe : T.MathUtils.damp(range, safe, 5.5, dt);
    camera.position
      .copy(probe)
      .sub(focus)
      .multiplyScalar(range / length)
      .add(focus);
    camera.lookAt(focus);
  };
}

// Derive boom obstacles from the same meshes the player sees. Call after updating moving parts.
export function meshBounds(object: T.Object3D): Solid {
  object.updateWorldMatrix(true, true);
  const { min, max } = new T.Box3().setFromObject(object);
  return box((min.x + max.x) / 2, (min.z + max.z) / 2, max.x - min.x, max.z - min.z, max.y, min.y);
}
