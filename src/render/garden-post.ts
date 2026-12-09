import * as T from 'three';
import { specimens, type Pollinator } from '../campaign/expeditions/pollinator.ts';
import type { FieldScene } from '../campaign/expeditions/field-scenes.ts';
import { seedMail } from './seed-mail.ts';
import type { RoofKit, RoofModels } from './roof-kit.ts';

// The press and the outgoing mail share one loading platform in the garden.
export function gardenPost(grove: T.Group, kit: RoofKit, models: RoofModels) {
  const { box, drum, group, mats: m } = kit;
  const platform = group(grove);
  box(platform, m.wood, 2.28, 0.43, 0.15, 4.9, 0.19, 1.36);
  for (const x of [0.36, 2.42, 4.34])
    for (const z of [-0.35, 0.68]) box(platform, m.iron, x, 0.14, z, 0.16, 0.49, 0.16);
  for (const x of [-0.61, 0.61]) box(platform, m.iron, x, 0.91, -0.14, 0.1, 1.04, 0.14);
  box(platform, m.copper, 0, 1.44, -0.14, 1.44, 0.1, 0.19);
  const stamp = group(platform);
  box(stamp, m.iron, 0, 0.94, -0.14, 0.09, 0.65, 0.1);
  box(stamp, m.copper, 0, 0.69, 0, 1.12, 0.09, 0.74);
  const ledger = group(platform);
  ledger.position.set(0, 0.55, 0.19);
  box(ledger, m.blue, 0, 0, 0, 1.48, 0.074, 0.93);
  for (const side of [-1, 1])
    box(ledger, m.paper, side * 0.353, 0.052, 0, 0.68, 0.054, 0.86).rotation.z = side * 0.035;
  const leaf = group(ledger);
  leaf.position.y = 0.094;
  box(leaf, m.paper, 0.345, 0, 0, 0.69, 0.018, 0.84);
  const marks = Array.from({ length: 6 }, (_, i) =>
    drum(ledger, m.dark, -0.56 + (i % 3) * 0.16, 0.092, -0.15 + Math.floor(i / 3) * 0.25, 0.056, 0.023),
  );
  const mail = seedMail();
  platform.add(mail.tray);
  mail.tray.scale.setScalar(2);
  // Twin brass runners rise from the sorting bench to the wagon's loading lip.
  const railStart = new T.Vector3(4.03, 0.45, 0.22),
    railEnd = new T.Vector3(6, 1.07, 1.05);
  const railDirection = railEnd.clone().sub(railStart),
    mid = railStart.clone().lerp(railEnd, 0.5);
  for (const offset of [-0.22, 0.22]) {
    const rail = box(platform, m.iron, mid.x, mid.y, mid.z + offset, railDirection.length(), 0.07, 0.08);
    rail.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), railDirection.clone().normalize());
  }
  const carriage = group(platform);
  box(carriage, m.copper, 0, 0, 0, 0.61, 0.075, 0.62);
  const trolley = models.cart.clone(true);
  grove.add(trolley);
  trolley.scale.multiplyScalar(2.15);
  trolley.rotation.y = -Math.PI / 2;
  for (const z of [0.58, 1.52]) box(grove, m.iron, 10, 0.03, z, 14, 0.14, 0.095);
  for (let i = 0; i < 15; i++) box(grove, m.wood, 3.22 + i * 0.96, -0.035, 1.05, 0.23, 0.15, 1.56);
  let lastPage = 0,
    imprint = 1;
  return (s: Pollinator, dt: number, sequence?: FieldScene, time = 0) => {
    if (s.page !== lastPage) {
      imprint = s.page > lastPage ? 0 : 1;
      lastPage = s.page;
    }
    imprint = Math.min(1, imprint + dt);
    const press = sequence === 'dispatch' ? T.MathUtils.smoothstep(time, 0.2, 1.6) : imprint;
    stamp.position.y = -0.15 * Math.sin(press * Math.PI);
    leaf.rotation.z = Math.PI * (1 - T.MathUtils.smoothstep(press, 0.35, 0.91));
    const target = specimens[Math.min(s.page, specimens.length - 1)];
    marks.forEach((mark, i) => (mark.material = (target >> i) & 1 ? m.copper : m.dark));
    const loading = sequence === 'dispatch' ? T.MathUtils.smoothstep(time, 3.8, 7.1) : 0;
    const rolling = sequence === 'dispatch' ? T.MathUtils.smoothstep(time, 7.7, 11.75) * 1.85 : 0;
    trolley.position.set(6 + rolling, 0.1, 1.05);
    carriage.position.lerpVectors(railStart, railEnd, loading);
    carriage.position.y += 0.053;
    mail.tray.position.copy(carriage.position);
    mail.tray.position.y += 0.057;
    mail.tray.position.x += rolling;
  };
}
