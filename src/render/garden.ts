import * as T from 'three';

// Paired pinnules follow each frond's central rib. Curved leaf blades catch
// the rim light on one half and keep a dark crease along the other.
export function plantBed(seed: number, length: number, flowering: boolean) {
  let state = seed;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const color = new T.Color(),
    p = new T.Vector3();
  function blade(root: T.Vector3, tip: T.Vector3, width: number, hue: number, light: number) {
    const base = positions.length / 3;
    const direction = tip.clone().sub(root);
    const side = new T.Vector3(direction.z, 0, -direction.x).normalize().multiplyScalar(width);
    const center = root.clone().lerp(tip, 0.45);
    for (const [point, shade] of [
      [root, 0.72],
      [center.clone().add(side), 1.05],
      [center.clone().sub(side), 0.85],
      [tip, 1.15],
      [center.clone().add(new T.Vector3(0, 0.025, 0)), 1.14],
    ] as const) {
      positions.push(point.x, point.y, point.z);
      color.setHSL(hue, 0.41, Math.min(0.82, light * shade * 1.32), T.SRGBColorSpace);
      colors.push(color.r, color.g, color.b);
    }
    for (const n of [0, 1, 4, 0, 4, 2, 1, 3, 4, 4, 3, 2]) indices.push(base + n);
  }
  for (let cluster = 0; cluster < Math.ceil(length * 6); cluster++) {
    const x = (random() - 0.5) * length,
      z = (random() - 0.5) * 0.48;
    const h = 0.35 + random() * 0.93;
    for (let frond = 0; frond < 5; frond++) {
      const angle = random() * Math.PI * 2,
        span = 0.2 + random() * 0.47;
      const dx = Math.cos(angle),
        dz = Math.sin(angle);
      const pt = (t: number) =>
        new T.Vector3(
          x + dx * span * t ** 1.45,
          0.03 + h * (1.4 * t - 0.64 * t * t),
          z + dz * span * t ** 1.45,
        );
      blade(pt(0), pt(1), 0.009, 0.22, 0.29);
      for (let j = 1; j <= 8; j++) {
        const t = j / 9,
          origin = pt(t);
        const size = 0.05 + 0.12 * Math.sin(t * Math.PI);
        for (const sign of [-1, 1]) {
          p.copy(origin).add(
            new T.Vector3(
              dx * 0.08 - dz * size * sign,
              0.05 + random() * 0.035,
              dz * 0.08 + dx * size * sign,
            ),
          );
          blade(origin, p, 0.015 + size * 0.09, 0.2 + random() * 0.07, 0.18 + random() * 0.18);
        }
      }
    }
    if (flowering && cluster % 3 === 0) {
      const head = new T.Vector3(x, h + 0.1, z);
      blade(new T.Vector3(x, 0, z), head, 0.014, 0.22, 0.35);
      for (let j = 0; j < 9; j++) {
        const a = j * 2.4,
          r = 0.06 + random() * 0.1;
        const tip = head.clone().add(new T.Vector3(Math.cos(a) * r, 0.03 + random() * 0.07, Math.sin(a) * r));
        blade(head, tip, 0.047, 0.085, 0.54 + random() * 0.15);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const m = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.69, side: T.DoubleSide }),
  );
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function hangDryingLine(parent: T.Object3D, x: number, y: number, z: number) {
  const line = new T.Group();
  line.position.set(x, y, z);
  parent.add(line);
  const rope = new T.Mesh(
    new T.TubeGeometry(
      new T.CatmullRomCurve3([
        new T.Vector3(-2.1, 0.12, 0),
        new T.Vector3(0, -0.06, 0),
        new T.Vector3(2.1, 0.12, 0),
      ]),
      16,
      0.012,
      6,
      false,
    ),
    new T.MeshStandardMaterial({ color: 0x827568, roughness: 0.94 }),
  );
  line.add(rope);
  for (const side of [-1, 1]) {
    const pole = new T.Mesh(
      new T.CylinderGeometry(0.032, 0.047, y + 0.25, 12),
      new T.MeshStandardMaterial({ color: 0x566963, metalness: 0.58, roughness: 0.64 }),
    );
    pole.position.set(side * 2.1, -y / 2 + 0.12, 0);
    line.add(pole);
  }
  const cloths = [0x836858, 0x627b79, 0x928980].map((color, i) => {
    const w = 0.54 + i * 0.14,
      h = 0.8 - i * 0.13;
    const geo = new T.PlaneGeometry(w, h, 12, 9);
    const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color, side: T.DoubleSide, roughness: 0.95 }));
    m.position.set((i - 1) * 1.08, -h / 2 - 0.035, 0);
    line.add(m);
    const base = new Float32Array(geo.attributes.position.array);
    (geo.attributes.position as T.BufferAttribute).setUsage(T.DynamicDrawUsage);
    return { geo, base, h };
  });
  return (clock: number, strength: number) => {
    cloths.forEach(({ geo, base, h }, i) => {
      const pos = geo.attributes.position;
      for (let j = 0; j < pos.count; j++) {
        const off = j * 3,
          x = base[off],
          y = base[off + 1],
          free = 0.5 - y / h;
        const flutter = Math.sin(clock * 4.7 + x * 5 + i * 0.8 - free * 2.7);
        pos.setXYZ(
          j,
          x + free * 0.045 * Math.sin(clock * 2 + i),
          y + free * strength * (0.035 + 0.035 * flutter),
          strength * free * (0.14 + 0.17 * flutter) + free * 0.033 * Math.sin(13 * x + clock * 8),
        );
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    });
  };
}

export function runnerBean(seed: number) {
  const plant = new T.Group();
  const stem = (t: number) =>
    new T.Vector3(0.085 * Math.sin(t * 9 + seed), t * 0.88, 0.07 * Math.cos(t * 9 + seed));
  const points = Array.from({ length: 16 }, (_, i) => stem(i / 15));
  plant.add(
    new T.Mesh(
      new T.TubeGeometry(new T.CatmullRomCurve3(points), 27, 0.012, 6, false),
      new T.MeshStandardMaterial({ color: 0x678340, roughness: 0.61 }),
    ),
  );
  const shape = new T.Shape();
  shape.moveTo(0, -0.015);
  shape.bezierCurveTo(-0.18, -0.12, -0.23, 0.09, 0, 0.31);
  shape.bezierCurveTo(0.22, 0.09, 0.17, -0.12, 0, -0.015);
  const blade = new T.ShapeGeometry(shape, 9);
  const positions = blade.attributes.position;
  for (let i = 0; i < positions.count; i++)
    positions.setZ(i, 0.042 * Math.sin(positions.getY(i) * 8) - 0.18 * Math.abs(positions.getX(i)));
  blade.computeVertexNormals();
  const leaf = new T.MeshStandardMaterial({ color: 0x467b44, side: T.DoubleSide, roughness: 0.54 });
  for (let i = 1; i < 9; i++) {
    const bud = new T.Mesh(blade, leaf);
    bud.position.copy(stem(i / 10));
    bud.rotation.set(0.53 + Math.sin(i) * 0.19, seed + i * 2.4, i % 2 ? 0.75 : -0.75);
    bud.scale.setScalar(0.63 + 0.17 * Math.sin(i * 0.67));
    plant.add(bud);
  }
  const blossom = new T.SphereGeometry(0.032, 9, 7),
    scarlet = new T.MeshStandardMaterial({ color: 0xcd4436, roughness: 0.64 });
  for (let i = 0; i < 5; i++) {
    const flower = new T.Mesh(blossom, scarlet);
    flower.position.copy(stem(0.79 + i * 0.037));
    flower.position.x += 0.035 * Math.sin(i * 2.3);
    flower.scale.set(0.75, 1.35, 1);
    plant.add(flower);
  }
  return plant;
}

// The petiole starts at local z=0. A raised central rib gives the two halves different light.
export function bridgeLeafGeometry() {
  const vertices: number[] = [], indices: number[] = [], shades: number[] = [];
  const lengths = [0, .08, .19, .33, .48, .58];
  const widths = [.009, .025, .126, .156, .083, .003];
  for (const [i, z] of lengths.entries()) {
    const t = z / lengths[lengths.length - 1];
    const y = .085 * Math.sin(t * Math.PI) - .042 * t;
    vertices.push(-widths[i], y, z, 0, y + widths[i] * .28, z, widths[i], y - .013 * t, z);
    shades.push(.73,.81,.66, 1,.99,.80, .86,.94,.77);
    if (i === 0) continue;
    const a = 3 * (i - 1);
    indices.push(a,a+3,a+1, a+1,a+3,a+4, a+1,a+4,a+2, a+2,a+4,a+5);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(shades, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function openBridgeLeaf(leaf: T.Object3D, along: number, side: number, growth: number, airflow: number, time: number) {
  const open = T.MathUtils.smoothstep(growth, along * .72, along * .72 + .21);
  const gust = Math.sin(time * 7.2 - along * 7.5);
  leaf.visible = open > .001;
  leaf.scale.set(.12 + .88 * open, open, open);
  // Rotate about the petiole. The blade curls into the shoot, opens, then streams downwind.
  leaf.rotation.order = 'YXZ';
  leaf.rotation.y = (side < 0 ? Math.PI : 0) + side * (.22 + along * .3 + airflow * (.57 + .08 * gust));
  leaf.rotation.x = -.92 * (1 - open) - .16 + .055 * Math.sin(time * 2.1 - along * 5) + airflow * .19 * gust;
  leaf.rotation.z = side * (.23 + .37 * (1 - open) + airflow * .12 * Math.sin(time * 6.5 - along * 5));
}
