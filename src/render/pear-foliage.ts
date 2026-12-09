import * as T from 'three';
import type { MachineSet } from './machine-set.ts';

// Fold each leaf along its midrib so the two faces catch different amounts of sky light.
export function pearFoliage(set: MachineSet) {
  const leaf = new T.BufferGeometry();
  leaf.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [0, 0, 0, 0.2, 0.07, -0.094, 0.46, 0.13, 0, 0.18, 0.09, 0.12, 0.19, 0.13, 0],
      3,
    ),
  );
  leaf.setIndex([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4]);
  leaf.computeVertexNormals();
  const paints = [0x65805a, 0x849053, 0x446452].map(
    (color) => new T.MeshStandardMaterial({ color, side: T.DoubleSide, roughness: 0.71 }),
  );
  const tip = new T.SphereGeometry(1, 8, 6);
  return (parent: T.Group, x: number, y: number, z: number, side: number, index: number) => {
    const spray = set.group(parent);
    spray.position.set(x, y, z);
    spray.rotation.z = side * (0.16 + 0.22 * Math.cos(index * 2.4));
    spray.rotation.y = side < 0 ? Math.PI : 0;
    for (let n = 0; n < 4; n++) {
      const l = new T.Mesh(leaf, paints[(index + n) % paints.length]);
      l.position.set(n * 0.062, n * 0.016, 0);
      l.rotation.y = (n % 2 ? 1 : -1) * (0.48 + 0.21 * n);
      l.rotation.x = -0.15 + Math.sin(index * 3 + n) * 0.47;
      l.rotation.z = (n - 2) * 0.13;
      spray.add(l);
    }
    const blossom = set.group(spray);
    blossom.position.set(0.21, 0.14, 0.045);
    for (let n = 0; n < 5; n++) {
      const petal = new T.Mesh(tip, set.mats.paper);
      petal.position.set(Math.sin(n * 1.257) * 0.055, Math.cos(n * 1.257) * 0.055, 0.02);
      petal.scale.set(0.056, 0.071, 0.033);
      petal.rotation.z = -n * 1.257;
      blossom.add(petal);
    }
    set.oval(blossom, set.mats.copper, 0, 0, 0.057, 0.035, 0.035, 0.021);
    return blossom;
  };
}
