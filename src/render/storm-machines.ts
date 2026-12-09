import { seatAge } from './mechanical-motion.ts';
import * as T from 'three';
import type { MachineRoom } from '../campaign/rooftops/machine-room.ts';
import {
  cisterns,
  filled,
  bellNames,
  bellHandoffTime,
  bellWalk,
  returns,
  irisFlights,
  irisFooting,
  rewindTime,
  echoScores,
} from '../campaign/rooftops/storm-machines.ts';
import type { MachineSet, Shot } from './machine-set.ts';

export function headerTanks(set: MachineSet) {
  const { root, mats: m, box, group, drum, oval, tag, pose, prop } = set;
  set.roof(9.3, 4.6);
  prop('pipe', -3.58, 0, -1.55, 0.85);
  const bedX = (i: number) => -0.86 + i * 1.54;
  const fills = cisterns.map((c, i) => {
    const x = bedX(i);
    box(root, m.iron, x, 0.25, -0.49, 1.24, 0.48, 1.12);
    for (const side of [-1, 1]) {
      box(root, m.copper, x + side * 0.55, 1.02, -0.49, 0.07, 1.46, 1.09);
      box(root, m.dark, x + side * 0.3, 0.9, -0.82, 0.46, 1.18, 0.1);
      for (let j = 0; j <= 3; j++)
        box(root, m.paper, x + side * 0.42, 0.49 + j * 0.34, -0.02, 0.11, 0.024, 0.06);
    }
    set.block(box(root, m.iron, x, 1.73, -0.49, 1.24, 0.08, 1.11));
    tag(c.name, x, 2.06, -0.85, 1.32);
    return [0, 1].map((j) =>
      box(root, j ? m.leaf : m.blue, x + (j - 0.5) * 0.55, 0.48, -0.43, 0.44, 0.02, 0.72),
    );
  });
  const herbs = cisterns.map((_, i) => {
    const x = bedX(i);
    box(root, m.wood, x, 0.24, -1.58, 1.31, 0.43, 0.78);
    box(root, m.soil, x, 0.47, -1.58, 1.17, 0.08, 0.64);
    const plant = prop('flowers', x, 0.48, -1.58, 0.49 + 0.12 * i);
    return { plant, base: plant.scale.clone() };
  });
  const valves = cisterns.map((_, i) => oval(root, m.dark, bedX(i), 1.75, 0.02, 0.09, 0.09, 0.09));
  box(root, m.copper, 0, 2.58, -0.71, 6.8, 0.13, 0.13);
  const spout = group(root);
  drum(spout, m.copper, 0, 2.37, -0.71, 0.13, 0.42);
  box(spout, m.copper, 0, 2.16, -0.43, 0.23, 0.12, 0.66);
  const stream = drum(root, m.water, 0, 1.79, -0.18, 0.067, 0.67);
  const pump = group(root);
  pump.position.set(-2.64, 0.74, 0.07);
  box(root, m.iron, -2.64, 0.37, 0.07, 0.82, 0.74, 0.68);
  box(pump, m.copper, 0, 0.38, 0, 0.1, 0.78, 0.1);
  oval(pump, m.paper, 0, 0.81, 0, 0.17, 0.095, 0.1);
  const bubble = oval(root, m.blue, -2.64, 1.48, -0.35, 0.16, 0.16, 0.16);
  tag('Rain', -3.31, 1.2, -0.23, 0.61);
  tag('Spring', -1.98, 1.2, -0.23, 0.8);
  return (r: MachineRoom, t: number, dt: number): Shot[] => {
    const s = r.locks;
    spout.position.x = bedX(s.spout);
    pump.rotation.z = -s.lever * 0.83;
    bubble.visible = s.charge >= 0;
    bubble.material = s.charge ? m.leaf : m.blue;
    fills.forEach((pair, i) =>
      pair.forEach((o, j) => {
        const h = 0.025 + (1.12 * s.levels[i][j]) / cisterns[i].mix[j];
        o.scale.y = h;
        o.position.y = 0.48 + h / 2;
      }),
    );
    valves.forEach((light, i) => {
      light.material = filled(s, i) ? m.amber : m.iron;
      const { plant, base } = herbs[i];
      const fullness = s.levels[i][0] + s.levels[i][1];
      const growth = T.MathUtils.damp(plant.scale.y / base.y, 0.33 + 0.23 * fullness, 5, dt);
      plant.scale.copy(base).multiplyScalar(growth);
    });
    stream.visible = s.flow > 0;
    stream.position.x = bedX(s.outlet);
    stream.material = s.liquid ? m.leaf : m.water;
    pose(0, -2.6, 0, 0.91, Math.PI, Math.abs(s.lever) > 0.1, t, dt);
    pose(1, bedX(s.spout), 0, 0.94, Math.PI, s.valve, t, dt);
    return [
      [-2.05, 0.92, -0.05, 5.35, 2.32, -0.22],
      [0.66, 0.94, -0.12, 6.65, 2.57, 0.32],
    ];
  };
}

export function stormCarillon(set: MachineSet) {
  const { root, mats: m, box, group, oval, beam, tag, pose } = set;
  set.roof(8, 4.9);
  set.prop('lantern', -3.33, 1.08, -1.51, 0.82);
  const bellX = (i: number) => (i - 2) * 1.02,
    tubeX = (i: number) => (i - 1) * 1.55;
  for (const x of [-2.85, 2.85]) {
    box(root, m.iron, x, 1.75, -0.75, 0.16, 3.5, 0.23);
    beam(root, m.copper, [x, 2.54, -0.7], [x - Math.sign(x) * 0.72, 3.31, -0.7], 0.1);
  }
  box(root, m.wood, 0, 3.38, -0.73, 5.9, 0.22, 0.3);
  const bellShape = new T.LatheGeometry(
    [
      [0.04, 0],
      [0.16, -0.1],
      [0.19, -0.34],
      [0.3, -0.51],
      [0.34, -0.56],
      [0.32, -0.6],
    ].map(([x, y]) => new T.Vector2(x, y)),
    28,
  );
  const bells = bellNames.map((name, i) => {
    const g = group(root);
    g.position.set(bellX(i), 3.21, -0.7);
    const skin = new T.Mesh(bellShape, m.copper);
    g.add(skin);
    skin.scale.setScalar(1.43 - i * 0.12);
    oval(g, m.iron, 0, -0.69 + i * 0.052, 0, 0.079, 0.119, 0.079);
    tag(name, bellX(i), 2.06, -0.85, 0.86);
    return g;
  });
  const pads = ['West', 'Middle', 'East'].map((word, i) => {
    const x = tubeX(i);
    set.block(box(root, m.iron, x, 0.49, 0.87, 0.5, 0.95, 0.55));
    tag(word, x, 0.38, 1.21, 0.77);
    return oval(root, m.copper, x, 1.01, 0.87, 0.26, 0.075, 0.28);
  });
  box(root, m.copper, 0, 1.46, -0.37, 4.52, 0.073, 0.08);
  const mallet = group(root);
  box(mallet, m.wood, 0, -0.35, 0.08, 0.054, 0.76, 0.062);
  oval(mallet, m.copper, 0, -0.7, 0.09, 0.072, 0.11, 0.075);
  box(mallet, m.wood, 0, 0.38, 0, 0.066, 0.72, 0.066);
  oval(mallet, m.paper, 0, 0.74, 0, 0.15, 0.16, 0.15);
  const felt = box(root, m.leaf, 0, 1.01, 0.87, 0.44, 0.12, 0.37);
  const echo = oval(root, m.amber, 0, 0, 0, 0.13, 0.13, 0.13);
  const staves = echoScores.map((_, i) =>
    oval(root, m.dark, -0.46 + i * 0.31, 3.39, -0.55, 0.068, 0.068, 0.055),
  );
  return (r: MachineRoom, t: number, dt: number): Shot[] => {
    const s = r.bells,
      swapped = s.done >= 3,
      x = bellX(s.hammer),
      z = tubeX(s.damper),
      u = 1 - s.wave / 1.58;
    bells.forEach(
      (g, i) => (g.rotation.z = i === s.pitch ? Math.sin((1.78 - s.ring) * 15) * s.ring * 0.21 : 0),
    );
    const score = echoScores[Math.min(s.done, echoScores.length - 1)],
      ret = returns[s.wave ? s.pitch : score[s.note]];
    pads.forEach((p, i) => (p.material = i === ret ? m.amber : m.copper));
    staves.forEach((p, i) => (p.material = i < s.done ? m.amber : m.dark));
    mallet.position.set(x, 1.47, -0.37);
    mallet.rotation.x = -0.24 - (s.ring > 1.4 ? (s.ring - 1.4) * 1.8 : 0);
    felt.position.set(z, 1.07 + s.felt * 0.44, 1);
    echo.visible = s.wave > 0;
    if (echo.visible)
      echo.position.set(
        T.MathUtils.lerp(bellX(s.pitch), tubeX(returns[s.pitch]), u),
        2.57 - 1.48 * u + 0.4 * Math.sin(Math.PI * u),
        -0.65 + 1.52 * u,
      );
    const change = swapped ? 1 - s.exchange / bellHandoffTime : 0;
    const blend = change * change * (3 - 2 * change);
    for (const seat of [0, 1]) {
      const foot = bellWalk(seat, x, z, change);
      pose(
        seat,
        foot.x,
        0,
        foot.z,
        foot.facing,
        swapped === (seat === 0) ? s.felt > 0 : s.struck,
        t,
        dt,
      ).prop.visible = false;
    }
    const striker: Shot = [0.26 * x, 1.35, -0.24, 7.65, 2.45, 2.85];
    const catcher: Shot = [0.47 * z, 0.83, 0.79, 6.75, 2.98, -0.1];
    if (change === 0) return [striker, catcher];
    if (change === 1) return [catcher, striker];
    const between = (a: Shot, b: Shot) => a.map((v, i) => T.MathUtils.lerp(v, b[i], blend)) as Shot;
    return [between(striker, catcher), between(catcher, striker)];
  };
}

export function lanternIris(set: MachineSet) {
  const { root, mats: m, box, group, oval, beam, pose, prop } = set;
  const laneX = (lane: number) => (lane - 1.5) * 1.18,
    rowZ = (row: number) => 2.75 - row * 1.08;
  let length = 0;
  const offsets = irisFlights.map((path) => {
    const start = length;
    length += path.length;
    return start;
  });
  const glassCoats = [0x547d81, 0x668389, 0x5c8580, 0x64817d].map(
    (color) =>
      new T.MeshPhysicalMaterial({
        color,
        metalness: 0.32,
        roughness: 0.26,
        clearcoat: 0.8,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
  );
  const litGlass = new T.MeshStandardMaterial({
    color: 0xffdf92,
    emissive: 0xeba24d,
    emissiveIntensity: 0.53,
    metalness: 0.23,
    roughness: 0.27,
  });
  const lead = new T.LineBasicMaterial({ color: 0x9faa9d, transparent: true, opacity: 0.68 });
  const tracery = new T.BufferGeometry().setFromPoints(
    [
      [-0.46, 0],
      [-0.21, 0.22],
      [-0.21, 0.22],
      [0, 0.35],
      [0, 0.35],
      [0.21, 0.22],
      [0.21, 0.22],
      [0.46, 0],
      [0.46, 0],
      [0.21, -0.22],
      [0.21, -0.22],
      [0, -0.35],
      [0, -0.35],
      [-0.21, -0.22],
      [-0.21, -0.22],
      [-0.46, 0],
    ].map(([x, z]) => new T.Vector3(x, 0.013, z)),
  );
  box(root, m.wood, 0, -0.16, rowZ(0), 5.08, 0.32, 1.14);
  const center = rowZ(length / 2);
  for (const edge of [-2.59, 2.59]) {
    box(root, m.copper, edge, -0.14, center, 0.15, 0.28, length * 1.08 + 1.25);
    for (let j = 0; j <= length; j += 3) {
      box(root, m.iron, edge, -2.61, rowZ(j), 0.14, 5.22, 0.16);
      beam(root, m.copper, [edge, -3.8, rowZ(j)], [edge, -0.25, rowZ(j + 2)], 0.088);
    }
  }
  for (const x of [2.72, 3.58]) box(root, m.iron, x, -0.14, center, 0.09, 0.18, length * 1.08 + 2);
  box(root, m.soil, 0, -4.45, center, 5.0, 0.32, length * 1.08 + 2);
  for (let j = 0; j < length; j += 3) {
    const z = rowZ(j);
    prop('flowers', j % 2 ? 0.95 : -0.92, -4.31, z, 0.96);
    for (const side of [-1, 1]) prop('pane', side * 2.6, -3.95, z, 0.95, Math.PI / 2);
  }
  const glass = irisFlights.map((path, flight) =>
    path.map((_, row) =>
      Array.from({ length: 4 }, (_, col) => {
        const p = group(root);
        p.position.set(laneX(col), 0, rowZ(offsets[flight] + row + 1));
        const pane = box(p, glassCoats[(row + col) % 4], 0, -0.045, 0, 1.08, 0.09, 0.96);
        p.add(new T.LineSegments(tracery, lead));
        box(p, m.copper, 0, -0.065, 0.48, 1.13, 0.095, 0.056);
        const etch = oval(p, m.copper, 0, 0.025, 0, 0.082, 0.015, 0.22);
        etch.rotation.y = 0.67;
        return { p, pane, etch };
      }),
    ),
  );
  const cradle = group(root);
  for (let i = -2; i <= 2; i++) box(cradle, m.wood, i * 0.185, -0.055, 0, 0.174, 0.11, 0.78);
  for (const side of [-1, 1]) box(cradle, m.copper, side * 0.47, -0.075, 0, 0.055, 0.14, 0.84);
  const carriage = group(root);
  set.block(box(carriage, m.wood, 0, -0.055, 0, 1.12, 0.14, 1.26), true);
  box(carriage, m.copper, 0.48, 0.38, 0, 0.065, 0.78, 0.065);
  box(carriage, m.iron, 0.13, 0.75, -0.35, 0.74, 0.065, 0.09);
  const lamp = group(carriage);
  lamp.position.set(-0.36, 0.43, -0.3);
  prop('lantern', 0, 0, 0, 1.22, 0, lamp);
  const lens = oval(lamp, m.amber, 0, 0.32, -0.19, 0.16, 0.12, 0.11);
  const glow = oval(root, litGlass, 0, 0.016, 0, 0.36, 0.018, 0.32);
  const shaftMaterial = new T.MeshBasicMaterial({
    color: 0xffdf9d,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const shaft = new T.Mesh(new T.ConeGeometry(0.4, 1, 24, 1, true), shaftMaterial);
  root.add(shaft);
  const source = new T.Vector3(),
    dest = new T.Vector3(),
    dir = new T.Vector3(),
    axis = new T.Vector3(0, 1, 0);
  const latches = irisFlights.map((path, i) => {
    const end = offsets[i] + path.length,
      x = laneX(path.at(-1)!),
      z = rowZ(end);
    const latch = group(root);
    latch.position.set(x + 0.42, 0.04, z - 0.22);
    box(latch, m.iron, 0, 0.18, 0, 0.2, 0.36, 0.17);
    const handle = group(latch);
    handle.position.y = 0.33;
    box(handle, m.copper, 0, 0.11, 0, 0.07, 0.22, 0.07);
    box(handle, m.amber, 0, 0.24, 0, 0.32, 0.052, 0.069);
    const shutters = Array.from({ length: 6 }, (_, j) =>
      box(root, m.blue, (j - 2.5) * 0.73, -1.18, z + 0.64, 0.71, 0.08, 2.52),
    );
    const hinge = new T.Mesh(new T.TorusGeometry(0.84, 0.04, 9, 30), m.copper);
    hinge.position.set(0, -1.67, z + 0.64);
    hinge.rotation.x = Math.PI / 2;
    root.add(hinge);
    const keeper = oval(latch, m.blue, 0, 0.255, 0.095, 0.085, 0.085, 0.035);
    return { handle, shutters, keeper, seated: seatAge() };
  });
  return (r: MachineRoom, t: number, dt: number): Shot[] => {
    const s = r.iris,
      idx = Math.min(irisFlights.length - 1, s.done),
      path = irisFlights[idx],
      finished = s.done === irisFlights.length;
    const row = finished ? path.length : s.row;
    const foot = irisFooting(s),
      n = offsets[idx] + row;
    const x = laneX(foot.lane),
      z = rowZ(offsets[idx] + (finished ? path.length : foot.row)),
      y = foot.y;
    const recovery = s.recoil > 0,
      rewindAge = rewindTime(s.missedRow) - s.recoil;
    cradle.visible = recovery;
    cradle.position.set(x, rewindAge < 0.24 ? -0.36 : y, z);
    const sight = laneX(s.beam),
      spot = rowZ(Math.min(n + 1, offsets[idx] + path.length));
    const trolleyZ = z + 0.26;
    carriage.position.set(3.16, 0, trolleyZ);
    source.set(2.8, 0.75, trolleyZ - 0.3);
    dest.set(sight, 0, spot);
    dir.copy(source).sub(dest);
    shaft.scale.y = dir.length();
    shaft.position.copy(source).lerp(dest, 0.5);
    shaft.quaternion.setFromUnitVectors(axis, dir.normalize());
    shaft.visible = s.focus && !finished;
    lamp.rotation.y = Math.atan2(source.x - dest.x, source.z - dest.z);
    lens.visible = s.focus;
    glow.visible = shaft.visible;
    glow.position.set(sight, 0.017, spot);
    glass.forEach((flight, f) =>
      flight.forEach((line, j) =>
        line.forEach(({ p, pane, etch }, col) => {
          const failed = recovery && f === idx && j + 1 === s.missedRow && col === s.dest;
          const fold = failed
            ? T.MathUtils.smoothstep(s.recoil, 0, 0.22) *
              T.MathUtils.smoothstep(rewindAge, 0, 0.17) *
              (1 - T.MathUtils.smoothstep(Math.abs(s.missedRow - foot.row), 0.85, 1.35))
            : 0;
          p.rotation.x = (fold * Math.PI) / 2;
          p.position.y = -0.48 * Math.sin(p.rotation.x);
          p.position.z = rowZ(offsets[f] + j + 1) - 0.48 * (1 - Math.cos(p.rotation.x));
          p.visible = Math.abs(offsets[f] + j - n) < 10;
          const past = f < idx || (f === idx && j < row),
            here = !finished && f === idx && j === row,
            valid = irisFlights[f][j] === col;
          const lit = here && s.focus && Math.abs(s.beam - col) < 0.32;
          pane.material = lit && valid ? litGlass : past && valid ? m.leaf : glassCoats[(j + col) % 4];
          etch.visible = valid && (past || here);
          etch.material = lit || past ? m.amber : m.copper;
        }),
      ),
    );
    latches.forEach(({ handle, shutters, keeper, seated }, i) => {
      const locked = i < s.done;
      const age = seated(locked, dt);
      const throwHandle = locked ? T.MathUtils.smoothstep(age, 0, 0.22) : 0;
      const rebound = age >= 0.22 && age < 0.55
        ? 0.12 * Math.sin((age - 0.22) * 30) * Math.exp(-(age - 0.22) * 9)
        : 0;
      handle.rotation.z = -1.32 * throwHandle + rebound;
      keeper.material = throwHandle > 0.9 ? m.amber : m.blue;
      shutters.forEach((blade, j) => {
        const start = 0.08 + 0.052 * j;
        blade.rotation.z = locked ? -1.32 * T.MathUtils.smoothstep(age, start, start + 0.34) : 0;
      });
    });
    pose(0, x, y, z, Math.PI, s.row === path.length, t, dt, foot.vertical, foot.airborne, 0);
    pose(1, 3.3, 0.015, trolleyZ + 0.24, -Math.PI / 2, s.focus, t, dt, 0, false, 0);
    return [
      [x * 0.37, 0.14, z - 0.69, 4.35, 3.6, 0.08],
      [0.99, 0.18, z - 0.46, 7.1, 6.65, 0.12],
    ];
  };
}
