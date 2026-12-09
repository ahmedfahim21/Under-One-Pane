import * as T from 'three';
import { roofHalfDepth } from '../campaign/rooftops/traversal.ts';

// A willow hurdle. Split withies run across the walk and weave over and under
// the lengthwise rods. The two outer rods mark the last supported inch.
export function willowCrossing(parent: T.Group, material: T.Material, seed: number) {
  const rows = 38, pos: number[] = [], colors: number[] = [], indices: number[] = [], ends = [0];
  const length = 6; // Model units; the caller fits this to the actual distance between sills.
  const row = length / rows;
  const color = new T.Color();
  function vertex(x: number, y: number, z: number, tint: number, light: number) {
    pos.push(x, y, z);
    color.setHex(tint).multiplyScalar(light);
    colors.push(color.r, color.g, color.b);
    return pos.length / 3 - 1;
  }
  function quad(a: number, b: number, c: number, d: number) {
    indices.push(a, b, d, b, c, d);
  }
  for (let i = 0; i < rows; i++) {
    const x = i * row, noise = Math.sin(i * 7.1 + seed);
    const bark = [0x978255, 0xa69468, 0x89845a, 0x947b52][(i + seed) % 4];
    // A rounded crown puts the highest fibres at sole level.
    const first = pos.length / 3;
    for (let j = 0; j <= 16; j++) {
      const z = roofHalfDepth * (2 * j / 16 - 1);
      const weave = 0.5 + 0.5 * Math.cos(Math.PI * (i + j / 2));
      const y = -0.009 - 0.024 * weave;
      for (const [u, h, shade] of [[0, -0.09, 0.58], [0.08, -0.027, 0.84],
        [0.46, 0.008, 1.07], [0.93, -0.014, 0.95], [1, -0.08, 0.62]]) {
        vertex(x + row * u, y + h, z, bark, shade + 0.035 * noise);
      }
      if (j) for (let k = 0; k < 4; k++) {
        const a = first + (j - 1) * 5 + k;
        quad(a, a + 5, a + 6, a + 1);
      }
    }
    // Braided living rims wrap around the binding rods, below the walking surface.
    for (const side of [-1, 1]) for (const strand of [-1, 1]) {
      const start = pos.length / 3;
      for (let j = 0; j <= 2; j++) {
        const phase = (i + j / 2) * 0.92;
        for (let k = 0; k < 7; k++) {
          const angle = k * Math.PI * 2 / 7;
          vertex(x + row * j / 2, -0.12 + strand * 0.032 * Math.sin(phase) + 0.055 * Math.cos(angle),
            side * (roofHalfDepth - 0.092) + strand * 0.032 * Math.cos(phase) + 0.055 * Math.sin(angle),
            strand > 0 ? 0x546338 : 0x76814a, 0.85 + 0.13 * Math.cos(angle));
          if (j) {
            const a = start + (j - 1) * 7 + k, b = start + (j - 1) * 7 + (k + 1) % 7;
            quad(a, b, b + 7, a + 7);
          }
        }
      }
    }
    if (i % 3 === 1) {
      const side = i % 2 ? 1 : -1, base = pos.length / 3;
      const edge = side * (roofHalfDepth - 0.11);
      vertex(x, -0.08, edge, 0x505f36, 0.86);
      vertex(x + row * 0.53, -0.13, edge + side * 0.06, 0x617444, 1);
      vertex(x + row * 0.55, -0.11, edge, 0x9baf69, 1.1);
      vertex(x + row * 0.58, -0.14, edge - side * 0.065, 0x526932, 0.9);
      vertex(x + row, -0.25, edge + side * 0.055, 0x697b42, 0.92);
      indices.push(base,base+1,base+2, base,base+2,base+3, base+1,base+4,base+2, base+2,base+4,base+3);
    }
    ends.push(indices.length);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, material);
  parent.add(mesh);
  return (startX: number, fullLength: number, exposed: number) => {
    mesh.visible = exposed > 0;
    if (!mesh.visible) return;
    const count = Math.min(rows, Math.ceil(rows * exposed / fullLength));
    geo.setDrawRange(0, ends[count]);
    mesh.position.x = startX;
    mesh.scale.x = exposed / (count * row);
  };
}
