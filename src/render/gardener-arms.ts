import * as T from 'three';

const names = ['rest', 'toolReady', 'toolWork', 'strideA', 'strideB', 'cradle'] as const;
type Pose = (typeof names)[number];
interface Bend {
  shoulderX: number;
  shoulderY: number;
  elbowX: number;
  elbowY: number;
}
function bend(pose: Pose, side: number): Bend {
  if (pose === 'cradle') return { shoulderX: -0.1, shoulderY: 0.95, elbowX: -0.52, elbowY: 0.54 };
  if (pose === 'toolReady' || pose === 'toolWork') {
    const work = pose === 'toolWork';
    return {
      shoulderX: work ? 0.04 : 0.22,
      shoulderY: side < 0 ? 0.66 : 0.86,
      elbowX: work ? -0.69 : -0.4,
      elbowY: work ? 0.7 : 0.46,
    };
  }
  const swing = pose === 'rest' ? 0 : pose === 'strideA' ? side : -side;
  return {
    shoulderX: 0.57,
    shoulderY: 0.12 + swing * 0.53,
    elbowX: -0.05,
    elbowY: 0.2 + Math.max(0, swing) * 0.26,
  };
}
export function bindGardenerArms(mesh: T.Mesh, broad: boolean) {
  const g = mesh.geometry,
    base = g.attributes.position,
    normal = g.attributes.normal;
  // Measure from the actual scans. Both hands extend laterally in their bind pose.
  if (!g.morphAttributes.position || !g.morphAttributes.normal)
    throw Error('Bind the gardener leg poses before the arm poses');
  const shoulder = broad ? new T.Vector3(0.041, 0.575, 0.148) : new T.Vector3(0.033, 0.672, 0.106);
  const elbow = broad ? new T.Vector3(0.047, 0.542, 0.278) : new T.Vector3(0.033, 0.633, 0.2);
  const shoulderBand = broad ? 0.065 : 0.047,
    elbowBand = broad ? 0.04 : 0.026;
  for (const name of names) {
    const positions = new Float32Array(base.count * 3),
      normals = new Float32Array(base.count * 3);
    const transforms = [-1, 1].map((side) => {
      const k = bend(name, side);
      return {
        upper: new T.Quaternion().setFromEuler(new T.Euler(k.shoulderX, k.shoulderY, 0, 'YXZ')),
        lower: new T.Quaternion().setFromEuler(new T.Euler(k.elbowX, k.elbowY, 0, 'YXZ')),
      };
    });
    const point = new T.Vector3(),
      direction = new T.Vector3(),
      posed = new T.Vector3();
    for (let i = 0; i < base.count; i++) {
      const x = base.getX(i),
        y = base.getY(i),
        z = base.getZ(i),
        side = z < 0 ? -1 : 1,
        across = Math.abs(z);
      // Only the shoulder seam blends into the jacket. Distal sleeves, cuffs and all five
      // fingers have exactly the same rigid forearm transform, including during crossfades.
      const arm =
        T.MathUtils.smoothstep(across, shoulder.z - 0.011, shoulder.z + shoulderBand) *
        T.MathUtils.smoothstep(y, broad ? 0.33 : 0.4, broad ? 0.39 : 0.46) *
        (1 - T.MathUtils.smoothstep(y, broad ? 0.64 : 0.7, broad ? 0.71 : 0.78)) *
        T.MathUtils.smoothstep(x, -0.09, -0.026);
      if (!arm) continue;
      const forearm = T.MathUtils.smoothstep(across, elbow.z - elbowBand, elbow.z + elbowBand);
      const q = transforms[side < 0 ? 0 : 1];
      point.set(x, y, across);
      posed.copy(point).sub(elbow).applyQuaternion(q.lower).add(elbow);
      posed
        .lerp(point, 1 - forearm)
        .sub(shoulder)
        .applyQuaternion(q.upper)
        .add(shoulder)
        .sub(point)
        .multiplyScalar(arm);
      positions.set([posed.x, posed.y, side * posed.z], i * 3);
      direction.set(normal.getX(i), normal.getY(i), side * normal.getZ(i));
      posed
        .copy(direction)
        .applyQuaternion(q.lower)
        .lerp(direction, 1 - forearm)
        .applyQuaternion(q.upper)
        .sub(direction)
        .multiplyScalar(arm);
      normals.set([posed.x, posed.y, side * posed.z], i * 3);
    }
    const delta = new T.BufferAttribute(positions, 3);
    delta.name = name;
    g.morphAttributes.position.push(delta);
    g.morphAttributes.normal.push(new T.BufferAttribute(normals, 3));
  }
  mesh.updateMorphTargets();
}
export function poseArms(
  meshes: T.Mesh[],
  phase: number,
  stride: number,
  work: number,
  hasTool: boolean,
  carry = 0,
) {
  for (const mesh of meshes) {
    const ids = mesh.morphTargetDictionary!,
      w = mesh.morphTargetInfluences!;
    for (const name of names) w[ids[name]] = 0;
    w[ids.cradle] = carry;
    const movement = stride * (hasTool ? 0.42 : 1) * (1 - work);
    w[ids[hasTool ? 'toolReady' : 'rest']] = 1 - work - movement;
    w[ids.toolWork] = work;
    const swing = 0.5 + 0.5 * Math.sin(phase);
    w[ids.strideA] = movement * swing;
    w[ids.strideB] = movement * (1 - swing);
    for (const name of names) if (name !== 'cradle') w[ids[name]] *= 1 - carry;
  }
}
