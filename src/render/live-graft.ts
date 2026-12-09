import * as T from 'three';
import { grafts, graftLeaf, graftSight, mirrorTolerance, leafTolerance, graftBed, mirrorStand, type Heliostat } from '../campaign/rooftops/heliostat.ts';
import { graftFloor, type Deck } from '../campaign/rooftops/traversal.ts';
import { willowCrossing } from './willow-crossing.ts';
import type { RoofKit } from './roof-kit.ts';

function leafBlade() {
  const pos: number[] = [], indices: number[] = [], colors: number[] = [];
  const green = new T.Color();
  for (let j = 0; j <= 14; j++) {
    const t = j / 14, width = Math.pow(Math.sin(Math.PI * t), 0.85) * (j % 2 ? 0.145 : 0.134);
    for (let k = -1; k <= 1; k++) {
      pos.push(0.59 * t, Math.sin(t * Math.PI) * (k ? 0.035 : 0.069) - 0.067 * t * t,
        width * k + 0.035 * t * t);
      green.setHex(k ? (k < 0 ? 0x486038 : 0x657d45) : 0xa1a95a);
      colors.push(green.r, green.g, green.b);
    }
    if (j) for (let k = 0; k < 2; k++) {
      const a = (j - 1) * 3 + k;
      indices.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function liveGrafts(root: T.Group, kit: RoofKit) {
  const { group, box, oval, drum, mats: m } = kit;
  const assembly = group(root), lanes = [group(assembly), group(assembly)];
  lanes[0].position.z = 3.05;
  lanes[1].position.z = -3.05;
  const willow = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.9 });
  const shootSkin = new T.MeshStandardMaterial({ color: 0x717842, roughness: 0.91 });
  const blade = leafBlade(), point = new T.Vector3(), up = new T.Vector3(0, 1, 0);
  const beamMaterial = new T.MeshBasicMaterial({ color: 0xffeab2, transparent: true, opacity: 0.64, depthWrite: false });
  const stemPath = new T.CatmullRomCurve3([
    new T.Vector3(), new T.Vector3(-0.11, 0.3, 0.045), new T.Vector3(0.07, 0.68, -0.06), new T.Vector3(0, 1, 0),
  ]);
  const stemGeometry = new T.TubeGeometry(stemPath, 20, 0.027, 7, false);
  function sprig(frame: T.Group, t: number, turn: number, size: number) {
    const leaf = new T.Mesh(blade, willow);
    leaf.position.copy(stemPath.getPoint(t));
    leaf.rotation.set(0, turn, 0.28);
    leaf.scale.setScalar(size);
    frame.add(leaf);
    return leaf;
  }
  const parts = grafts.map((_, i) => {
    const frame = group(assembly), mirror = group(frame);
    const fx = mirrorStand.x, fz = 3.05 + mirrorStand.z, bz = -3.05 + graftBed.z;
    mirror.position.set(fx, 1, fz);
    box(frame, m.wornSteel, fx, 0.085, fz, mirrorStand.width, 0.17, mirrorStand.depth);
    drum(frame, m.copper, fx, 0.48, fz, 0.085, 0.66);
    oval(mirror, m.copper, 0, 0, 0, 0.65, 0.73, 0.09);
    for (const sign of [-1, 1]) {
      oval(mirror, m.paper, 0, 0.01, sign * 0.065, 0.57, 0.65, 0.08);
      box(frame, m.iron, fx + sign * 0.62, 0.65, fz, 0.07, 1.03, 0.09);
      drum(frame, m.copper, fx + sign * 0.62, 1.03, fz, 0.09, 0.1);
    }
    box(frame, m.wood, graftBed.x, graftBed.height / 2, bz, graftBed.width, graftBed.height, graftBed.depth);
    box(frame, m.nurseryLoam, graftBed.x, graftBed.height, bz, graftBed.width - 0.09, 0.015, graftBed.depth - 0.09);
    for (const [j, target] of grafts.entries()) {
      const x = target.beam * 1.3;
      box(frame, [m.copper, m.paper, m.blue][j], x, 0.42, bz + 0.26, 0.17, 0.19, 0.07);
      for (let n = 0; n <= j; n++)
        box(frame, m.iron, x + (n - j / 2) * 0.046, 0.45, bz + 0.301, 0.018, 0.068, 0.018);
    }
    const stem = group(frame);
    stem.position.set(-0.24, graftBed.height, bz);
    stem.add(new T.Mesh(stemGeometry, shootSkin));
    const leaves = [sprig(stem, 0.30, 2.85, 0.42), sprig(stem, 0.59, -0.4, 0.67), sprig(stem, 0.82, 2.6, 0.54)];
    const crown = group(frame), lip = new T.Mesh(blade, willow);
    crown.add(lip);
    for (let j = 0; j < 4; j++) {
      const petal = oval(crown, [m.copper,m.paper,m.blue][i], Math.cos(j * 1.57) * 0.045, 0.03,
        Math.sin(j * 1.57) * 0.045, 0.042, 0.096, 0.037);
      petal.rotation.z = -0.36 * Math.cos(j * 1.57);
    }
    const ray = drum(frame, beamMaterial, 0, 0, 0, 1, 1);
    const tip = oval(frame, m.amber, 0, 0, 0, 0.052, 0.063, 0.052);
    // Sight plane between the mirror and the bud. Project the target onto it
    // from the mirror centre so the visible aperture matches the simulation.
    const sightDepth = 0.96;
    const sightZ = T.MathUtils.lerp(fz, bz, sightDepth);
    const sightX = T.MathUtils.lerp(fx, grafts[i].beam * 1.3, sightDepth);
    const sightY = T.MathUtils.lerp(1, 1.04, sightDepth);
    const bore = mirrorTolerance * 1.3 * sightDepth;
    const ringSkin = new T.MeshStandardMaterial({ color: 0xcfad76, metalness: 0.56, roughness: 0.38 });
    const ring = new T.Mesh(new T.TorusGeometry(bore + 0.019, 0.019, 8, 40), ringSkin);
    ring.position.set(sightX, sightY, sightZ);
    frame.add(ring);
    const plate = new T.Shape();
    const left = T.MathUtils.lerp(fx, -1.3, sightDepth) - sightX - 0.1;
    const right = T.MathUtils.lerp(fx, 1.3, sightDepth) - sightX + 0.1;
    plate.moveTo(left, -0.20); plate.lineTo(right, -0.20); plate.lineTo(right, 0.20);
    plate.lineTo(left, 0.20); plate.closePath();
    const hole = new T.Path();
    hole.absarc(0, 0, bore, 0, Math.PI * 2, true);
    plate.holes.push(hole);
    const sightGlass = new T.MeshStandardMaterial({
      color: 0x95afa3, metalness: 0.12, roughness: 0.25, transparent: true, opacity: 0.22, depthWrite: false,
    });
    const screen = new T.Mesh(new T.ExtrudeGeometry(plate, { depth: 0.016, bevelEnabled: false, curveSegments: 24 }), sightGlass);
    const railX = sightX + (left + right) / 2;
    box(frame, m.copper, railX, sightY - 0.2, sightZ, right - left, 0.024, 0.034);
    for (let tick = -8; tick <= 8; tick++) {
      const x = T.MathUtils.lerp(fx, tick * 1.3 / 8, sightDepth);
      box(frame, m.paper, x, sightY - 0.16, sightZ + 0.01, 0.011, tick % 2 ? 0.036 : 0.056, 0.009);
    }
    screen.position.copy(ring.position);
    screen.position.z -= 0.018;
    frame.add(screen);
    const calyx = new T.Mesh(new T.TorusGeometry(leafTolerance * 1.3, 0.009, 6, 32), m.paper);
    frame.add(calyx);
    // A bent brass bracket ties the sight to the garden bed.
    const bracket = new T.CatmullRomCurve3([new T.Vector3(sightX, 0.38, bz + 0.23),
      new T.Vector3(sightX, 0.48, sightZ), new T.Vector3(sightX, sightY - bore, sightZ)]);
    frame.add(new T.Mesh(new T.TubeGeometry(bracket, 12, 0.024, 7, false), m.copper));
    const petals = crown.children.slice(1);
    const crossings = lanes.map((lane, side) => willowCrossing(lane, willow, i + side));
    return { frame, mirror, stem, leaves, crown, ray, tip, crossings, bz, sightDepth, ringSkin, petals, calyx };
  });
  return {
    update(s: Heliostat, clock: number, list?: Deck[]) {
      assembly.visible = !!list;
      if (!list) return;
      const floor = graftFloor(list, s, clock), sight = graftSight(s);
      for (const [i,p] of parts.entries()) {
        const station = list[2*i], span = list[2*i+1], active = i === s.grown;
        p.frame.position.x = station.x;
        const aim = active ? s.aim : grafts[i].beam;
        const x = T.MathUtils.clamp(active ? graftLeaf(s) : grafts[i].beam, -1.28, 1.28) * 1.3;
        const sway = Math.sin(clock * 2.1 + i) * (active && s.blowing ? 0.031 : 0.009);
        p.mirror.rotation.y = aim * 0.5;
        p.crown.position.set(x, 1.04 + sway, p.bz);
        p.calyx.visible = active;
        p.calyx.position.copy(p.crown.position);
        p.crown.rotation.set(0.1, -0.28, 0.27 + (active ? s.wind * 0.38 : 0) + sway);
        point.copy(p.crown.position).sub(p.stem.position);
        p.stem.scale.set(1, point.length(), 1);
        p.stem.quaternion.setFromUnitVectors(up, point.normalize());
        p.leaves.forEach((leaf, j) => { leaf.rotation.z = 0.26 + 2 * sway * Math.cos(j); });
        p.ringSkin.emissive.setHex(active ? (s.powered && sight.onMark ? 0xd4b46c : 0x775731) : 0x000000);
        p.ringSkin.emissiveIntensity = active && sight.onMark && s.powered ? 0.74 : 0.41;
        p.petals.forEach((petal, j) => {
          const turn = j * Math.PI / 2, opening = i < s.grown ? 1 : active ? s.light : 0;
          petal.rotation.z = -Math.cos(turn) * (0.36 + opening * 0.92);
          petal.rotation.x = Math.sin(turn) * (0.36 + opening * 0.92);
        });
        p.tip.position.set(aim * 1.3, 1.04, p.bz);
        if (active && !sight.onMark) p.tip.position.lerp(p.mirror.position, 1 - p.sightDepth);

        point.copy(p.tip.position).sub(p.mirror.position);
        p.ray.position.copy(p.mirror.position).lerp(p.tip.position, 0.5);
        p.ray.scale.set(0.017, point.length(), 0.017);
        p.ray.quaternion.setFromUnitVectors(up, point.normalize());
        p.ray.visible = p.tip.visible = active && s.powered;
        const exposed = floor[2*i+1];
        for (const show of p.crossings) show(span.x - span.w, span.w * 2, exposed ? exposed.w * 2 : 0);
      }
    },
    showLane(side: number, visible: boolean) { lanes[side].visible = visible; },
  };
}
