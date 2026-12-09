// Bake compact, ground-anchored convex slices from the same GLBs used by loadProp.
import { readFile, writeFile } from 'node:fs/promises';
import { Box3, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const root = new URL('../', import.meta.url);
const models = JSON.parse(await readFile(new URL('assets/models.json', root)));
const ids = [
  'root-planter',
  'bridge-latch',
  'roof-vent',
  'maintenance-cart',
  'cart',
  'cart-switch',
  'vine-bumper',
  'station-door',
  'track-sign',
  'wind-spinner',
  'shutter-slats',
  'vine-step',
  'shutter-crank',
  'curved-pipe-assembly',
];
const planes = Array.from({ length: 12 }, (_, i) => [
  Math.cos((i * Math.PI) / 6),
  Math.sin((i * Math.PI) / 6),
]);
const profiles = {};
for (const id of ids) {
  const glb = await readFile(new URL('assets/' + models[id], root));
  const end = 20 + glb.readUInt32LE(12),
    doc = JSON.parse(glb.toString('utf8', 20, end));
  // Geometry-only GLB so the server-side bake does not need DOM image decoders.
  for (const mesh of doc.meshes) for (const p of mesh.primitives) delete p.material;
  delete doc.images;
  delete doc.textures;
  delete doc.materials;
  const json = Buffer.from(JSON.stringify(doc)),
    padded = (json.length + 3) & ~3;
  const clean = Buffer.alloc(20 + padded + glb.length - end, 32);
  glb.copy(clean, 0, 0, 20);
  clean.writeUInt32LE(clean.length, 8);
  clean.writeUInt32LE(padded, 12);
  json.copy(clean, 20);
  glb.copy(clean, 20 + padded, end);
  const { scene } = await new GLTFLoader().parseAsync(
    clean.buffer.slice(clean.byteOffset, clean.byteOffset + clean.length),
    '',
  );
  const bounds = new Box3().setFromObject(scene),
    size = bounds.getSize(new Vector3()),
    center = bounds.getCenter(new Vector3());
  const span = Math.max(size.x, size.z),
    height = size.y / span;
  const slices = Array.from({ length: 4 }, () => planes.map(() => -Infinity));
  const add = (slice, p) =>
    planes.forEach(([nx, nz], i) => {
      slices[slice][i] = Math.max(slices[slice][i], nx * p.x + nz * p.z);
    });
  scene.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const geom = mesh.geometry,
      pos = geom.attributes.position;
    const points = Array.from({ length: pos.count }, (_, i) => {
      const p = new Vector3().fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      return p.sub(new Vector3(center.x, bounds.min.y, center.z)).divideScalar(span);
    });
    const count = geom.index?.count ?? pos.count;
    for (let i = 0; i < count; i += 3) {
      const tri = [0, 1, 2].map((k) => points[geom.index ? geom.index.getX(i + k) : i + k]);
      for (let slice = 0; slice < 4; slice++) {
        const lo = (height * slice) / 4,
          hi = (height * (slice + 1)) / 4;
        for (let k = 0; k < 3; k++) {
          const p = tri[k],
            q = tri[(k + 1) % 3];
          if (p.y >= lo - 1e-8 && p.y <= hi + 1e-8) add(slice, p);
          for (const level of [lo, hi])
            if ((p.y - level) * (q.y - level) < 0) add(slice, p.clone().lerp(q, (level - p.y) / (q.y - p.y)));
        }
      }
    }
  });
  if (!slices.flat().every(Number.isFinite)) throw Error('Empty hull in ' + id);
  profiles[id] = {
    height: Number(height.toFixed(6)),
    slices: slices.map((s) => s.map((v) => Number(v.toFixed(6)))),
  };
}
const out = new URL('src/core/prop-profiles.json', root);
const content = JSON.stringify(profiles, null, 2) + '\n';
if (process.argv.includes('--check')) {
  if ((await readFile(out, 'utf8')) !== content)
    throw Error('Collision profiles differ from shipping GLBs. Run node scripts/bake-colliders.mjs.');
} else await writeFile(out, content);
