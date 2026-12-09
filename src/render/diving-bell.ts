import * as T from 'three';
import { intakes, type Dive } from '../campaign/expeditions/diving-bell.ts';
import type { FieldScene } from '../campaign/expeditions/field-scenes.ts';
import type { RoofKit } from './roof-kit.ts';
import { copyRig, gait, type Gardener } from './actors.ts';

export function divingBell(basin: T.Group, kit: RoofKit, gardeners: Gardener[]) {
  const { box, group, drum, oval, mats: m } = kit;
  const bell = group(basin);
  const metal = new T.MeshStandardMaterial({ color: 0x9a6950, metalness: 0.63, roughness: 0.43 });
  const rim = new T.MeshStandardMaterial({ color: 0xc39664, metalness: 0.58, roughness: 0.36 });
  const ringGeo = new T.TorusGeometry(0.86, 0.075, 10, 48);
  const port = new T.Mesh(ringGeo, rim);
  port.position.set(0, 0.04, 0.61);
  bell.add(port);
  const profile = [
    [0.73, -1.04],
    [1.04, -0.86],
    [1.08, -0.62],
    [1.09, 0.4],
    [0.99, 0.76],
    [0.76, 1.02],
    [0.36, 1.18],
    [0.07, 1.2],
  ];
  const shell = new T.Mesh(
    new T.LatheGeometry(
      profile.map(([r, y]) => new T.Vector2(r, y)),
      46,
      0.78,
      Math.PI * 2 - 1.56,
    ),
    metal,
  );
  bell.add(shell);
  drum(bell, m.iron, 0, -0.88, 0, 1.05, 0.26);
  drum(bell, rim, 0, -0.7, 0, 1.085, 0.09);
  oval(bell, metal, 0, 0.86, 0, 0.96, 0.37, 0.95);
  drum(bell, m.dark, 0, 1.17, 0, 0.26, 0.28);
  oval(bell, m.dark, 0, 0, -0.51, 0.86, 0.79, 0.16);
  for (let j = 0; j < 14; j++) {
    const angle = (j * 2 * Math.PI) / 14;
    oval(bell, m.iron, Math.cos(angle) * 0.86, 0.04 + Math.sin(angle) * 0.86, 0.65, 0.046, 0.046, 0.048);
  }
  for (const x of [-0.93, 0.93]) {
    box(bell, m.iron, x, -0.63, 0, 0.12, 1.08, 0.14);
    box(bell, m.iron, x, -1.17, 0.02, 0.18, 0.12, 1.45);
  }
  const helm = group(bell);
  helm.position.set(0.49, -0.08, 0.47);
  const wheel = new T.Mesh(new T.TorusGeometry(0.22, 0.035, 8, 24), rim);
  helm.add(wheel);
  for (const angle of [0, Math.PI / 3, (2 * Math.PI) / 3])
    box(helm, m.iron, 0, 0, 0, 0.41, 0.032, 0.047).rotation.z = angle;
  oval(bell, m.amber, -0.68, 0.76, 0.54, 0.16, 0.14, 0.15);
  const operator = copyRig(gardeners[1], bell);
  operator.prop.visible = operator.shadow.visible = false;
  operator.rig.position.set(-0.15, -0.655, 0.27);
  operator.rig.scale.setScalar(1.07);
  const swimmer = copyRig(gardeners[0], basin),
    diver = swimmer.rig;
  swimmer.shadow.visible = swimmer.prop.visible = false;
  diver.scale.setScalar(1.12);
  const spool = group(basin);
  for (const x of [-2.7, 2.7]) {
    box(basin, m.brick, x, 1.45, -1.38, 0.68, 3.1, 1.22);
    box(basin, m.iron, x, 2.99, -1.38, 0.85, 0.16, 1.36);
  }
  box(basin, m.iron, 0, 3.1, -1.38, 6.35, 0.25, 0.46);
  const sheave = new T.Mesh(new T.TorusGeometry(0.34, 0.089, 10, 30), rim);
  sheave.position.set(0, 2.81, 1.42);
  spool.add(sheave);
  box(spool, m.iron, 0, 3, 0.05, 1.05, 0.32, 3.17);
  const cable = box(basin, m.iron, 0, 0, 0, 0.075, 1, 0.075);
  const segments = 18;
  const tube = new T.InstancedMesh(new T.CylinderGeometry(0.062, 0.062, 1, 8), m.paper, segments);
  const collars = new T.InstancedMesh(new T.CylinderGeometry(0.083, 0.083, 0.084, 8), m.copper, segments / 3);
  tube.frustumCulled = collars.frustumCulled = false;
  basin.add(tube, collars);
  const from = new T.Vector3(),
    to = new T.Vector3(),
    last = new T.Vector3(),
    point = new T.Vector3(),
    delta = new T.Vector3(),
    up = new T.Vector3(0, 1, 0),
    body = new T.Object3D();
  let lastX = 0,
    lastY = 1,
    lastBell = 0,
    lastDepth = 1,
    heading = 1,
    gripOffset = 0;
  return (s: Dive, dt: number, sequence?: FieldScene, time = 0) => {
    const entering = sequence === 'soundings',
      drop = entering ? 2.05 * (1 - T.MathUtils.smoothstep(time, 0.1, 3.5)) : 0;
    bell.position.set(s.bell, -s.depth + drop, 1.48);
    spool.position.x = s.bell;
    const roof = bell.position.y + 1.24;
    cable.position.set(s.bell, (2.82 + roof) * 0.5, 1.42);
    cable.scale.y = Math.max(0.04, 2.82 - roof);
    const bellMove = Math.hypot(s.bell - lastBell, s.depth - lastDepth) / Math.max(dt, 0.001);
    gait(operator, 0, 0, bellMove > 0.12 || s.grip >= 0, dt);
    operator.rig.rotation.y = 0.19 + Math.sin(s.current * 0.7) * 0.08;
    operator.body.rotation.x = T.MathUtils.damp(operator.body.rotation.x, s.grip >= 0 ? 0.18 : 0.04, 5, dt);
    helm.rotation.z += dt * (0.12 + Math.min(bellMove, 5.5)) * (s.bell < lastBell ? -1 : 1);
    const dx = s.x - lastX,
      dy = s.y - lastY,
      speed = Math.hypot(dx, dy) / Math.max(dt, 0.001);
    if (Math.abs(dx) > 0.43 * dt) heading = Math.sign(dx);
    gait(swimmer, s.grip < 0 ? Math.min(3.7, speed) : 0, 0, s.grip >= 0, dt);
    const side = s.grip >= 0 ? (s.bell < intakes[s.grip].x ? -1 : 1) : -heading;
    diver.rotation.y = T.MathUtils.damp(
      diver.rotation.y,
      (s.grip >= 0 ? -side : heading) * Math.PI * 0.5,
      6.8,
      dt,
    );
    swimmer.body.rotation.x = T.MathUtils.damp(
      swimmer.body.rotation.x,
      s.grip >= 0 ? 0.24 : 0.22 + Math.min(0.88, speed * 0.23),
      5.4,
      dt,
    );
    diver.rotation.z = T.MathUtils.damp(
      diver.rotation.z,
      T.MathUtils.clamp((-dy / Math.max(dt, 0.001)) * 0.105, -0.45, 0.45) * heading,
      5.4,
      dt,
    );
    const bellClearance = 1 - T.MathUtils.smoothstep(Math.hypot(s.x - s.bell, s.y - s.depth), 1.4, 3.3);
    gripOffset = T.MathUtils.damp(gripOffset, s.grip >= 0 ? side * 0.56 : 0, 9, dt);
    diver.position.set(s.x + gripOffset, -s.y - 0.48, 0.44 + 2.97 * bellClearance);
    if (entering) {
      diver.position.x += 2.25 * (1 - T.MathUtils.smoothstep(time, 3.5, 9));
      diver.position.y += drop;
    }
    from.set(s.bell - 0.73, bell.position.y - 0.3, bell.position.z + 0.53);
    to.set(diver.position.x, diver.position.y + 0.63, diver.position.z - 0.03);
    const slack = T.MathUtils.clamp(1 - Math.hypot(s.x - s.bell, s.y - s.depth) / s.hose, 0, 1);
    last.copy(from);
    for (let i = 1; i <= segments; i++) {
      const t = i / segments,
        arch = 4 * t * (1 - t);
      point.lerpVectors(from, to, t);
      point.y -= arch * (0.07 + 1.75 * slack);
      point.z += arch * slack * (0.38 + 0.21 * Math.sin(s.current * 1.2 + t * 6));
      delta.copy(point).sub(last);
      body.position.copy(last).lerp(point, 0.5);
      body.scale.set(1, delta.length() + 0.012, 1);
      body.quaternion.setFromUnitVectors(up, delta.normalize());
      body.updateMatrix();
      tube.setMatrixAt(i - 1, body.matrix);
      if (i % 3 === 0) {
        body.scale.setScalar(1);
        body.updateMatrix();
        collars.setMatrixAt(i / 3 - 1, body.matrix);
      }
      last.copy(point);
    }
    tube.instanceMatrix.needsUpdate = collars.instanceMatrix.needsUpdate = true;
    lastX = s.x;
    lastY = s.y;
    lastBell = s.bell;
    lastDepth = s.depth;
    return { x: diver.position.x, y: diver.position.y + 0.62, z: diver.position.z };
  };
}
