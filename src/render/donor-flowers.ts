import * as T from 'three';
import { lupinGeometry, lupinPlant } from './lupin.ts';
import { species } from '../campaign/expeditions/pollinator.ts';
// The pressed specimen and the living plant are drawn from the same branches and petals.
type Part = { position: T.Vector3; size: T.Vector3; rotation: T.Euler; color: number };
const leaf = 0x698152,
  stem = 0x60734e;
function specimen(i: number) {
  const parts: Part[] = [];
  const piece = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    tilt = 0,
    yaw = 0,
    pitch = 0,
  ) =>
    parts.push({
      position: new T.Vector3(x, y, z),
      size: new T.Vector3(w, h, d),
      rotation: new T.Euler(pitch, yaw, tilt, 'YXZ'),
      color,
    });
  const branch = (x: number, y: number, z: number, tx: number, ty: number, tz: number, r = 0.046) => {
    const a = new T.Vector3(x, y, z),
      b = new T.Vector3(tx, ty, tz),
      v = b.clone().sub(a);
    parts.push({
      position: a.lerp(b, 0.5),
      size: new T.Vector3(r, v.length() / 2 + 0.04, r),
      rotation: new T.Euler().setFromQuaternion(
        new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()),
      ),
      color: stem,
    });
  };
  branch(0, 0, 0, 0, 1.24, 0, 0.07);
  if (i === 0) {
    // Sorrel: branching upright panicles, dotted with copper seed husks.
    for (let j = 0; j < 7; j++) {
      const x = (j - 3) * 0.26,
        z = Math.sin(j * 2.3) * 0.32,
        h = 1.75 - Math.abs(x) * 0.52;
      branch(0, 0.46, 0, x, h, z);
      for (let k = 0; k < 7; k++)
        piece(
          x * (0.62 + 0.06 * k) + 0.068 * Math.sin(k * 2.2),
          h - 0.55 + 0.09 * k,
          z,
          0.083,
          0.113,
          0.065,
          k % 2 ? 0xb36c55 : 0xbd8d69,
        );
    }
  } else if (i === 2) {
    // Vetch: one arching raceme with pendant pea blossoms and paired leaflets.
    for (let k = 0; k < 6; k++) {
      const x = -0.65 + 0.245 * k,
        y = 1.22 + 0.39 * Math.sin(k * 0.53);
      branch(k ? x - 0.245 : 0, k ? 1.22 + 0.39 * Math.sin((k - 1) * 0.53) : 0.3, 0, x, y, 0);
      piece(x, y - 0.17, 0.08, 0.133, 0.24, 0.15, 0x986b99, 0.32);
      piece(x + 0.09, y - 0.3, 0.15, 0.15, 0.16, 0.12, 0xb78da5, 0.78);
      for (const sign of [-1, 1])
        piece(x + sign * 0.1, y - 0.41, -0.12, 0.085, 0.23, 0.045, leaf, -sign * 0.75);
    }
  } else if (i === 3) {
    // Iris: narrow sword leaves, upright standards and curled falling sepals.
    for (let k = -2; k <= 2; k++) piece(k * 0.17, 0.61, 0, 0.115, 0.73, 0.058, leaf, -k * 0.22);
    for (let j = 0; j < 3; j++) {
      const a = j * 2.094;
      piece(Math.sin(a) * 0.22, 1.45, Math.cos(a) * 0.22, 0.23, 0.46, 0.115, 0x8b83bc, 0, a, 0.38);
      piece(Math.sin(a) * 0.48, 1.14, Math.cos(a) * 0.48, 0.23, 0.09, 0.48, 0x695e9d, 0, a, 0.37);
      piece(Math.sin(a) * 0.39, 1.22, Math.cos(a) * 0.39, 0.056, 0.06, 0.25, 0xd7b65e, 0, a, 0.3);
    }
  } else if (i === 4) {
    // Clover: a globular inflorescence above three heart-shaped leaflets.
    for (let j = 0; j < 38; j++) {
      const y = 1 - (2 * (j + 0.5)) / 38,
        r = Math.sqrt(1 - y * y),
        a = j * 2.4;
      piece(
        Math.sin(a) * r * 0.42,
        1.29 + y * 0.42,
        Math.cos(a) * r * 0.42,
        0.126,
        0.174,
        0.119,
        j % 3 ? 0xb87a87 : 0xd5aaaa,
        0,
        a,
        0.36,
      );
    }
    for (let j = 0; j < 3; j++) {
      const a = j * 2.094;
      piece(Math.sin(a) * 0.4, 0.52, Math.cos(a) * 0.4, 0.29, 0.075, 0.43, leaf, 0, a);
    }
  } else {
    // Mallow: five broad notched petals with a tall pollen column.
    for (let j = 0; j < 5; j++) {
      const a = (j * 2 * Math.PI) / 5;
      for (const offset of [-0.15, 0.15])
        piece(
          Math.sin(a + offset) * 0.46,
          1.18,
          Math.cos(a + offset) * 0.46,
          0.23,
          0.11,
          0.42,
          0xc98f98,
          0,
          a + offset,
          -0.32,
        );
      piece(Math.sin(a) * 0.29, 1.19, Math.cos(a) * 0.29, 0.035, 0.035, 0.28, 0x944e74, 0, a, -0.3);
    }
    piece(0, 1.36, 0, 0.095, 0.26, 0.095, 0xe2bc6e);
  }
  if (i !== 3 && i !== 4)
    for (const sign of [-1, 1]) piece(sign * 0.21, 0.43, -0.02, 0.13, 0.4, 0.055, leaf, -sign * 0.75);
  return parts;
}
const geometry = new T.SphereGeometry(1, 10, 8),
  mat = new T.MeshStandardMaterial({ roughness: 0.81 });
const forms = species.map((_, i) => i === 1 ? [] : specimen(i));
export function donorPlant(i: number) {
  if (i === 1) return lupinPlant();
  const parts = forms[i],
    mesh = new T.InstancedMesh(geometry, mat, parts.length),
    pose = new T.Object3D();
  parts.forEach((part, j) => {
    pose.position.copy(part.position);
    pose.rotation.copy(part.rotation);
    pose.scale.copy(part.size);
    pose.updateMatrix();
    mesh.setMatrixAt(j, pose.matrix);
    mesh.setColorAt(j, new T.Color(part.color));
  });
  return mesh;
}
export function fieldCard(i: number) {
  const c = document.createElement('canvas');
  c.width = 144;
  c.height = 186;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#dccda8';
  ctx.fillRect(0, 0, c.width, c.height);
  for (const p of [...forms[i]].sort((a, b) => a.position.z - b.position.z)) {
    ctx.save();
    ctx.translate(72 + p.position.x * 59, 146 - p.position.y * 63 - p.position.z * 12);
    ctx.rotate(-p.rotation.z);
    ctx.beginPath();
    ctx.ellipse(
      0,
      0,
      Math.max(p.size.x, p.size.z * 0.72) * 59,
      Math.max(p.size.y, p.size.z * 0.32) * 63,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fillStyle = '#' + p.color.toString(16).padStart(6, '0');
    ctx.fill();
    ctx.restore();
  }
  if (i === 1) {
    const points = lupinGeometry.attributes.position, colors = lupinGeometry.attributes.color;
    const triangles = lupinGeometry.index!, ink = new T.Color();
    for (let n = 0; n < triangles.count; n += 3) {
      ctx.beginPath();
      for (let k = 0; k < 3; k++) {
        const v = triangles.getX(n + k);
        const x = 72 + points.getX(v) * 59, y = 146 - points.getY(v) * 63 - points.getZ(v) * 12;
        if (k) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ink.fromBufferAttribute(colors, triangles.getX(n));
      ctx.fillStyle = ink.getStyle();
      ctx.fill();
    }
  }
  ctx.fillStyle = '#393a2f';
  ctx.font = 'italic 19px Georgia';
  ctx.textAlign = 'center';
  ctx.fillText(species[i].name, 72, 174);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
