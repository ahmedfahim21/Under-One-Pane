import * as T from 'three';
import { crossingBend, stemCount, stemRadius, stemWidthScale, vinePoint, type Puzzle } from '../campaign/bridge/crossing.ts';
import { bridgeLeafGeometry, openBridgeLeaf } from './garden.ts';

// One continuous fluted stem. Its rings use the exact same samples as the collision slices.
const sides = 36;
export function livingSpan(tip: T.Object3D) {
  const root = new T.Group();
  const bark = new T.BufferGeometry();
  const points = new T.BufferAttribute(new Float32Array((stemCount + 1) * sides * 3), 3).setUsage(T.DynamicDrawUsage);
  const colours = new T.BufferAttribute(new Float32Array(points.array.length), 3);
  const triangles: number[] = [];
  const shade = new T.Color();
  const sun = new T.Color(0x9aae51);
  for (let j = 0; j <= stemCount; j++) {
    for (let k = 0; k < sides; k++) {
      const i = j * sides + k, next = j * sides + (k + 1) % sides;
      if (j < stemCount) triangles.push(i, next, i + sides, next, next + sides, i + sides);
      const ridge = Math.cos(2 * Math.PI * k / 6 + j * 0.58);
      shade.setHex(0x365c3c).lerp(sun, 0.45 + 0.32 * ridge + 0.15 * Math.sin(j * 1.27));
      colours.setXYZ(i, shade.r, shade.g, shade.b);
    }
  }
  const rim = stemCount * sides;
  for (let k = 1; k < sides - 1; k++) triangles.push(rim, rim + k, rim + k + 1);
  bark.setAttribute('position', points);
  bark.setAttribute('color', colours);
  bark.setIndex(triangles);
  const stem = new T.Mesh(bark, new T.MeshStandardMaterial({ vertexColors: true, roughness: .62, side: T.DoubleSide }));
  root.add(stem, tip);
  const baseScale = tip.scale.clone();
  const blade = bridgeLeafGeometry();
  const greens = [0x98b851, 0x80a959, 0xc0c96c].map(color =>
    new T.MeshStandardMaterial({ color, vertexColors: true, side: T.DoubleSide, roughness: .72 }));
  const leaves = Array.from({ length: 24 }, (_, i) => new T.Mesh(blade, greens[i % 3]));
  root.add(...leaves);

  // Two rows of primroses unfold from the leaf axils when the weight can go on.
  const petals = new T.InstancedMesh(new T.SphereGeometry(1, 9, 6),
    new T.MeshStandardMaterial({ color: 0xffe9aa, emissive: 0x814326, roughness: .74 }), 5 * leaves.length);
  const hearts = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6),
    new T.MeshStandardMaterial({ color: 0xffc167, emissive: 0xcb6613 }), leaves.length);
  petals.frustumCulled = hearts.frustumCulled = false;
  petals.instanceMatrix.setUsage(T.DynamicDrawUsage);
  hearts.instanceMatrix.setUsage(T.DynamicDrawUsage);
  root.add(petals, hearts);
  const pose = new T.Object3D();
  let lastGrowth = -1, lastBend = -1, bloom = 0;
  const thickness = (s: Puzzle, t: number) =>
    (.38 + .62 * T.MathUtils.smoothstep(s.growth, 0, .56)) *
    (1 - (1 - s.bend) * (.21 * t + .6 * T.MathUtils.smoothstep(t, .73, 1)));
  function shape(s: Puzzle) {
    for (let j = 0; j <= stemCount; j++) {
      const p = vinePoint(s, j / stemCount);
      const a = vinePoint(s, Math.max(0, j - 1) / stemCount);
      const b = vinePoint(s, Math.min(stemCount, j + 1) / stemCount);
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      const taper = thickness(s, j / stemCount);
      for (let k = 0; k < sides; k++) {
        const theta = 2 * Math.PI * k / sides;
        const rib = .963 + .037 * Math.cos(theta * 6 + j * .58);
        const y = stemRadius * 1.12 * Math.cos(theta) * rib * taper;
        const z = stemRadius * stemWidthScale * Math.sin(theta) * rib * taper;
        points.setXYZ(j * sides + k, p.x - y * Math.sin(angle), p.y + y * Math.cos(angle), p.z + z);
      }
    }
    points.needsUpdate = true;
    bark.computeVertexNormals();
    bark.computeBoundingSphere();
    const end = vinePoint(s, .988);
    tip.position.set(end.x, end.y, end.z);
    tip.scale.copy(baseScale).multiplyScalar(T.MathUtils.smoothstep(s.growth, .02, .32) * (1.65 - 1.37 * s.bend));
    tip.rotation.z = .6 - s.bend;
    lastGrowth = s.growth;
    lastBend = s.bend;
  }
  function update(s: Puzzle, time: number, dt: number, airflow: number) {
    root.visible = s.growth > .005;
    if (!root.visible) { bloom = 0; return; }
    if (s.growth !== lastGrowth || s.bend !== lastBend) shape(s);
    const safe = s.latched || (s.blowing && s.bend >= crossingBend);
    bloom = safe ? Math.min(1, bloom + dt * 1.65) : 0;
    petals.visible = hearts.visible = safe;
    for (const [i, leaf] of leaves.entries()) {
      const t = (i + 1) / (leaves.length + 1), p = vinePoint(s, t), side = i % 2 ? 1 : -1;
      // The young leaves spiral around the stalk and turn into two rows as it bends.
      const upright = 1 - s.bend;
      const twist = upright * Math.sin(i * 2.38 + .6) * 1.45;
      const thick = thickness(s, t);
      leaf.position.set(p.x + upright * side * .18 * thick * Math.sin(twist), p.y + s.bend * .07,
        p.z + side * .28 * thick * Math.cos(twist));
      openBridgeLeaf(leaf, t, side, s.growth, airflow, time);
      leaf.rotation.y += twist;
      leaf.rotation.x -= upright * (.15 + .48 * t + .23 * Math.sin(i * 5.7));
      leaf.scale.z *= 1 + upright * .5;
      leaf.scale.multiplyScalar(.85 + .33 * Math.abs(Math.sin(i * 4.2)));
      if (!safe) continue;
      const open = T.MathUtils.smoothstep(bloom, t * .67, t * .67 + .31);
      const radius = (.073 + .025 * Math.cos(i * 5)) * open;
      const x = p.x, y = p.y + .155 + .008 * Math.sin(time * 3 + i), z = p.z + .386 * side;
      pose.position.set(x, y, z);
      pose.scale.setScalar(radius * .43);
      pose.updateMatrix();
      hearts.setMatrixAt(i, pose.matrix);
      for (let j = 0; j < 5; j++) {
        const angle = j * Math.PI * .4 + i, dx = Math.cos(angle), dz = Math.sin(angle);
        pose.position.set(x + dx * radius * .64, y + .012 * open, z + dz * radius * .64);
        pose.rotation.set(0, -angle, .37, 'YXZ');
        pose.scale.set(radius * .67, radius * .2, radius * .44);
        pose.updateMatrix();
        petals.setMatrixAt(i * 5 + j, pose.matrix);
      }
    }
    if (safe) {
      petals.instanceMatrix.needsUpdate = hearts.instanceMatrix.needsUpdate = true;
      hearts.material.emissiveIntensity = s.latched ? 1.9 : .85;
    }
  }
  return { root, update, stem, petals };
}
