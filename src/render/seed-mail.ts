import * as T from 'three';

// One tray carries all twenty-three envelopes. Fold lines and the handwritten address are
// painted into the paper so they stay attached in the close-up and on the moving wagon.
export function seedMail() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 400;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Cannot draw the seed envelope');
  ctx.fillStyle = '#cbbb92';
  ctx.fillRect(0, 0, 512, 400);
  ctx.strokeStyle = '#8d7958';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(3, 4);
  ctx.lineTo(256, 152);
  ctx.lineTo(509, 4);
  ctx.stroke();
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(6, 396);
  ctx.lineTo(165, 180);
  ctx.moveTo(506, 396);
  ctx.lineTo(344, 180);
  ctx.stroke();
  ctx.fillStyle = '#45514a';
  ctx.font = 'italic 41px Georgia';
  ctx.fillText('Runner beans', 36, 242);
  ctx.font = '27px Georgia';
  ctx.fillText('Mrs. Sen', 38, 297);
  ctx.fillText('Fourth-floor landing', 38, 343);
  ctx.fillStyle = '#926344';
  ctx.fillRect(421, 34, 52, 64);
  ctx.strokeStyle = '#d2bc88';
  ctx.lineWidth = 2;
  ctx.strokeRect(426, 39, 42, 54);
  const ink = new T.CanvasTexture(canvas);
  ink.colorSpace = T.SRGBColorSpace;
  ink.anisotropy = 4;
  const label = new T.MeshStandardMaterial({ map: ink, roughness: 0.95 }),
    paper = new T.MeshStandardMaterial({ color: 0xba9c72, roughness: 0.95 });
  const tray = new T.Group(),
    pile = new T.Group();
  tray.add(pile);
  const card = new T.BoxGeometry(0.31, 0.227, 0.017);
  const envelopes = new T.InstancedMesh(card, [paper, paper, paper, paper, label, paper], 23),
    transform = new T.Object3D();
  for (let i = 0; i < 23; i++) {
    const row = i < 11 ? 0 : 1,
      k = row ? i - 11 : i;
    transform.position.set(row ? 0.161 : -0.161, 0.123 + Math.sin(k * 2.3) * 0.01, (k - 5.4) * 0.03);
    transform.rotation.set(-0.28 + (k - 5.2) * 0.026, 0.08 * Math.sin(k * 1.73), 0.035 * Math.cos(k * 2.5));
    transform.updateMatrix();
    envelopes.setMatrixAt(i, transform.matrix);
  }
  pile.add(envelopes);
  const wood = new T.MeshStandardMaterial({ color: 0x82573c, roughness: 0.78 });
  for (const [x, y, z, w, h, d] of [
    [0, 0, 0, 0.73, 0.055, 0.49],
    [-0.35, 0.069, 0, 0.037, 0.16, 0.49],
    [0.35, 0.069, 0, 0.037, 0.16, 0.49],
    [0, 0.052, 0.23, 0.73, 0.092, 0.036],
    [0, 0.08, -0.23, 0.73, 0.16, 0.036],
  ]) {
    const part = new T.Mesh(new T.BoxGeometry(w, h, d), wood);
    part.position.set(x, y, z);
    tray.add(part);
  }
  return { tray, pile };
}
