import * as T from 'three';

// The two scanned gardeners face +X and have their soles at Y=0, in unit-height bind space.
// Bake jointed poses once. Three interpolates the same geometry in the colour and shadow passes.
const steps = 12;
const rise = steps,
  crest = steps + 1,
  reach = steps + 2,
  absorb = steps + 3;
type Foot = { forward: number; up: number; pitch: number };
function footTarget(frame: number, side: number): Foot {
  if (frame >= steps) {
    const leading = side > 0;
    if (frame === absorb) return { forward: leading ? 0.047 : -0.039, up: 0, pitch: 0 };
    // The trailing leg tucks the way the leading one does: knee lifted, shin hanging back a little.
    // With the boot held behind the hip instead, the shin swung past horizontal and the morphed
    // boot and calf twisted through each other.
    if (frame === rise)
      return { forward: leading ? 0.15 : -0.02, up: leading ? 0.15 : 0.08, pitch: leading ? 0.09 : -0.16 };
    if (frame === crest)
      return { forward: leading ? 0.17 : 0.06, up: leading ? 0.2 : 0.15, pitch: leading ? 0.08 : -0.12 };
    return { forward: leading ? 0.105 : -0.03, up: leading ? 0.004 : 0.045, pitch: leading ? 0.06 : -0.08 };
  }
  const phase = (frame / steps + (side > 0 ? 0 : 0.5)) % 1;
  // One foot travels back against the direction of motion while the other clears the ground.
  const swing = phase > 0.5,
    t = swing ? (phase - 0.5) * 2 : phase * 2;
  return {
    forward: swing ? -0.165 * Math.cos(Math.PI * t) : 0.165 * (1 - 2 * t),
    up: swing ? 0.105 * Math.sin(Math.PI * t) : 0,
    pitch: swing ? -0.3 * Math.sin(2 * Math.PI * t) : 0.1 * Math.cos(Math.PI * t),
  };
}

export const legFrames = { steps, rise, crest, reach, absorb };
const ankle = 0.069;
const hipDip = (frame: number) =>
  frame === absorb ? 0.09 : frame < steps ? 0.049 + 0.01 * Math.cos((frame * 4 * Math.PI) / steps) : 0.012;

// Two-bone solve for one leg in one baked frame. `side` -1 is the trailing leg, 1 the leading leg.
export function legJoints(frame: number, side: number, hip: number) {
  const knee = hip * 0.51,
    upper = hip - knee,
    lower = knee - ankle,
    hipX = hip > 0.4 ? 0.035 : 0.065,
    dip = hipDip(frame);
  const target = footTarget(frame, side),
    drop = hip - dip - ankle - target.up;
  const length = T.MathUtils.clamp(
    Math.hypot(target.forward, drop),
    Math.abs(upper - lower) + 0.0001,
    upper + lower - 0.0001,
  );
  const ray = Math.atan2(target.forward, drop);
  const thigh =
    ray +
    Math.acos(T.MathUtils.clamp((upper ** 2 + length ** 2 - lower ** 2) / (2 * upper * length), -1, 1));
  const calf =
    ray -
    Math.acos(T.MathUtils.clamp((lower ** 2 + length ** 2 - upper ** 2) / (2 * lower * length), -1, 1));
  const kx = hipX + upper * Math.sin(thigh),
    ky = hip - dip - upper * Math.cos(thigh);
  return {
    thigh,
    calf,
    kx,
    ky,
    ax: kx + lower * Math.sin(calf),
    ay: ky - lower * Math.cos(calf),
    pitch: target.pitch,
  };
}

export function bindGardenerLegs(mesh: T.Mesh, hip: number) {
  const geometry = mesh.geometry;
  const base = geometry.getAttribute('position'),
    normal = geometry.getAttribute('normal');
  const knee = hip * 0.51;
  const hipX = hip > 0.4 ? 0.035 : 0.065,
    ankleX = hipX;
  const poses: T.BufferAttribute[] = [],
    normals: T.BufferAttribute[] = [];
  for (let frame = 0; frame <= absorb; frame++) {
    const dip = hipDip(frame);
    const joints = [-1, 1].map((side) => legJoints(frame, side, hip));
    const positions = new Float32Array(base.count * 3),
      directions = new Float32Array(base.count * 3);
    for (let i = 0; i < base.count; i++) {
      const x = base.getX(i),
        y = base.getY(i),
        z = base.getZ(i),
        j = joints[z < 0 ? 0 : 1];
      const mask =
        (1 - T.MathUtils.smoothstep(y, hip - 0.025, hip + 0.06)) *
        (1 - T.MathUtils.smoothstep(Math.abs(z), 0.205, 0.27));
      const thighWeight = T.MathUtils.smoothstep(y, knee - 0.035, knee + 0.035);
      const bootWeight = 1 - T.MathUtils.smoothstep(y, ankle + 0.015, ankle + 0.06);
      const rotate = (a: number, px: number, py: number, tx: number, ty: number) => [
        tx + (x - px) * Math.cos(a) - (y - py) * Math.sin(a),
        ty + (x - px) * Math.sin(a) + (y - py) * Math.cos(a),
      ];
      const a = rotate(j.thigh, hipX, hip, hipX, hip - dip),
        b = rotate(j.calf, hipX, knee, j.kx, j.ky);
      const c = rotate(j.pitch, ankleX, ankle, j.ax, j.ay);
      const lx = T.MathUtils.lerp(T.MathUtils.lerp(b[0], a[0], thighWeight), c[0], bootWeight);
      const ly = T.MathUtils.lerp(T.MathUtils.lerp(b[1], a[1], thighWeight), c[1], bootWeight);
      positions[i * 3] = (lx - x) * mask;
      positions[i * 3 + 1] = T.MathUtils.lerp(-dip, Math.max(0, ly) - y, mask);
      const angle =
        T.MathUtils.lerp(T.MathUtils.lerp(j.calf, j.thigh, thighWeight), j.pitch, bootWeight) * mask;
      const nx = normal.getX(i),
        ny = normal.getY(i);
      directions[i * 3] = nx * Math.cos(angle) - ny * Math.sin(angle) - nx;
      directions[i * 3 + 1] = nx * Math.sin(angle) + ny * Math.cos(angle) - ny;
    }
    poses.push(new T.BufferAttribute(positions, 3));
    normals.push(new T.BufferAttribute(directions, 3));
  }
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = poses;
  geometry.morphAttributes.normal = normals;
  geometry.userData.gardenerLegs = true;
  mesh.updateMorphTargets();
}

export function poseLegs(
  meshes: T.Mesh[],
  phase: number,
  stride: number,
  air: number,
  vertical: number,
  landing: number,
) {
  const tick = ((phase / (2 * Math.PI)) % 1) * steps,
    frame = Math.floor(tick),
    blend = tick - frame;
  const takeoff = T.MathUtils.smoothstep(vertical, 0, 3.7),
    descent = T.MathUtils.smoothstep(-vertical, 0.25, 3.8);
  for (const mesh of meshes) {
    const weights = mesh.morphTargetInfluences!;
    weights.fill(0);
    const walk = stride * (1 - air) * (1 - landing);
    weights[frame] = walk * (1 - blend);
    weights[(frame + 1) % steps] = walk * blend;
    weights[rise] = air * takeoff;
    weights[reach] = air * descent;
    weights[crest] = air * (1 - takeoff - descent);
    weights[absorb] = landing * (1 - air);
  }
}
