import * as T from 'three';
import type { Passage } from '../campaign/workshop-state.ts';

type Stations = { dock: T.Group; engine: T.Group; incline: T.Group; chassis: T.Group; glazing: T.Group };
type Paints = {
  iron: T.Material;
  brass: T.Material;
  wood: T.Material;
  blue: T.Material;
  paper: T.Material;
  clay: T.Material;
};

export function workshopFittings(rooms: Stations, m: Paints) {
  const cube = new T.BoxGeometry(),
    axle = new T.CylinderGeometry(1, 1, 1, 18);
  const up = new T.Vector3(0, 1, 0),
    delta = new T.Vector3();
  function box(
    parent: T.Object3D,
    material: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const part = new T.Mesh(cube, material);
    part.position.set(x, y, z);
    part.scale.set(w, h, d);
    parent.add(part);
    return part;
  }
  function wheel(parent: T.Object3D, x: number, y: number, z: number, r: number) {
    const hub = new T.Group();
    parent.add(hub);
    hub.position.set(x, y, z);
    const rim = new T.Mesh(new T.TorusGeometry(r, r * 0.095, 8, 32), m.brass);
    hub.add(rim);
    for (let i = 0; i < 3; i++)
      box(hub, m.iron, 0, 0, 0, r * 1.86, r * 0.09, r * 0.13).rotation.z = (i * Math.PI) / 3;
    box(hub, m.wood, r * 0.77, 0, 0.08, r * 0.18, r * 0.2, 0.25);
    return hub;
  }
  function cable(p: T.Object3D, material: T.Material, r: number) {
    const c = new T.Mesh(axle, material);
    p.add(c);
    return (a: T.Vector3, b: T.Vector3) => {
      delta.copy(b).sub(a);
      c.position.copy(a).lerp(b, 0.5);
      c.scale.set(r, Math.max(0.001, delta.length()), r);
      c.quaternion.setFromUnitVectors(up, delta.normalize());
    };
  }
  function catwalk(p: T.Object3D, x: number, y: number, z: number, w: number, d: number) {
    box(p, m.wood, x, y - 0.08, z, w, 0.16, d);
    for (const side of [-1, 1]) box(p, m.iron, x, y - 0.2, z + side * (d * 0.5 - 0.04), w + 0.04, 0.18, 0.11);
    for (const ratio of [-0.41, 0, 0.41]) box(p, m.iron, x + ratio * w, y - 0.36, z, 0.16, 0.19, d);
  }
  const { dock, engine, incline, chassis, glazing } = rooms;
  const freightBoard = new T.Group();
  dock.add(freightBoard);
  catwalk(freightBoard, 0, 0.5, 0.8, 2.0, 0.46);
  const freightBrake = wheel(freightBoard, 0.71, 1.0, 0.63, 0.23);
  const trolleyCrank = wheel(dock, 0, 1.07, 0.54, 0.23);
  const cord = cable(dock, m.brass, 0.024);
  const a = new T.Vector3(),
    b = new T.Vector3();
  catwalk(chassis, 0, 0.55, 0.81, 2.32, 0.59);
  const handbrake = wheel(chassis, 0.85, 1.03, 0.62, 0.27);
  box(chassis, m.iron, 0.85, 0.55, 0.5, 0.19, 1.09, 0.31);
  const coolPump = box(chassis, m.brass, -0.81, 0.84, 0.5, 0.47, 0.085, 0.11);
  const brickwork = new T.Group();
  incline.add(brickwork);
  for (let j = -3; j <= 3; j++) {
    const x = j * 2.85;
    box(brickwork, m.iron, x, -0.29, 0, 2.87, 0.37, 1.6);
    box(brickwork, m.iron, x, -1.88, -0.43, 0.24, 3.12, 0.29);
    box(brickwork, m.brass, x + 1.4, -1.03, -0.43, 3.16, 0.095, 0.15).rotation.z = 0.45;
  }
  const diverter = wheel(engine, -0.12, 1.08, 0.53, 0.33),
    link = cable(engine, m.brass, 0.035);
  const intakeFlywheel = wheel(engine, -4.29, 1.29, 0.48, 0.56);
  for (const x of [-2.9, 2.9]) {
    for (const y of [0.45, 1.36, 2.64]) box(engine, m.iron, x, y, 0.48, 1.53, 0.08, 0.11);
    box(engine, m.brass, x - 0.86, 1.46, 0.11, 0.11, 2.88, 0.15);
  }
  catwalk(glazing, 0, 0, 0.48, 10.4, 1.8);
  const drum = wheel(glazing, 3.84, 1.08, 0.41, 0.39);
  box(glazing, m.iron, 3.84, 0.51, 0.16, 0.44, 1.02, 0.58);
  box(glazing, m.wood, 0, 4.1, 0, 8.7, 0.17, 0.25);
  for (const x of [-4.17, 4.17]) {
    box(glazing, m.iron, x, 2.07, -0.12, 0.24, 4.2, 0.25);
    box(glazing, m.brass, x * 0.91, 3.68, -0.12, 1.05, 0.12, 0.15).rotation.z = x < 0 ? 0.82 : -0.82;
  }
  const pulley = wheel(glazing, 0, 4, 0.14, 0.19);
  const nozzleLine = cable(glazing, m.brass, 0.029);
  const wrist = cable(glazing, m.iron, 0.026);
  return (s: Passage, dt: number) => {
    if (s.chapter === 'cart' && !s.finale) {
      freightBoard.position.x = s.cart;
      freightBrake.rotation.z = T.MathUtils.damp(freightBrake.rotation.z, s.braking ? 1.7 : -0.35, 9, dt);
      trolleyCrank.position.x = s.trolley;
      trolleyCrank.rotation.z = s.height * 2.1 + s.trolley * 0.23;
      cord(a.set(s.trolley, 1.18, 0.5), b.set(s.trolley, 4.02, 0.04));
    } else if (s.chapter === 'cart') {
      handbrake.rotation.z = T.MathUtils.damp(handbrake.rotation.z, s.run.brake ? 1.8 : -0.47, 9, dt);
      coolPump.rotation.z = T.MathUtils.damp(coolPump.rotation.z, s.previous ? -0.33 : 0.22, 9, dt);
      brickwork.position.x = -(s.run.distance % 2.85);
    } else if (s.chapter === 'shutter' && !s.finale) {
      diverter.rotation.z = -s.valve * 2.0;
      intakeFlywheel.rotation.z += s.pressure * dt * 11;
      link(a.set(-0.12 + Math.sin(s.valve) * 0.25, 1.28, 0.51), b.set(Math.sin(s.valve) * 0.33, 3.66, 0.47));
    } else if (s.chapter === 'shutter') {
      pulley.position.x = s.glass.x;
      pulley.rotation.z = s.glass.y * 3;
      drum.rotation.z = s.glass.y * 3.2;
      nozzleLine(a.set(s.glass.x, 3.96, 0.18), b.set(s.glass.x, s.glass.y, 0.26));
      wrist(a.set(s.glass.x - 0.38, 0.91, 0.7), b.set(s.glass.x, s.glass.y, 0.3));
    }
  };
}
