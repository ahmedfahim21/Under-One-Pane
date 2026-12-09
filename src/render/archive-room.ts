import * as T from 'three';
import type { Passage } from '../campaign/workshop-state.ts';
import { handle } from '../campaign/bridge/archive.ts';

// The live tip and the fan station are on opposite ends of the bay at the start
// of each drawer. Reserve space for Nell's boots, fan and overhead marker.
export function archiveFanFrame(tipX: number, tipY: number, fanX: number, aspect: number) {
  const left = Math.min(tipX - 0.75, fanX - 0.85);
  const right = Math.max(tipX + 0.75, fanX + 0.85);
  const top = Math.max(2.6, tipY + 0.65);
  return {
    x: (left + right) / 2,
    y: (top - 0.45) / 2,
    // The operator stands almost a metre closer to the lens than the vine.
    span: Math.max(5.7, right - left + 1.1, (top + 1.1) * aspect),
  };
}

// The sorter and packing fork work behind the operators. Fit the task in world
// space and leave foreground margin for the nearer gardener, tools and HUD.
export function seedHouseFrame(
  { sorting, packing }: Extract<Passage, { chapter: 'bridge' }>,
  role: number,
  actorX: number,
  aspect: number,
) {
  let left = actorX - 0.68, right = actorX + 0.68, top: number;
  if (sorting.round === 3) {
    left = Math.min(left, packing.x - 0.98);
    right = Math.max(right, packing.x + 0.98);
    top = Math.max(2.25, packing.height + 0.27);
  } else {
    const basket = role === 0 ? 0 : sorting.round === 1 ? -2.65 : 2.65;
    const sample = role === 0 ? sorting.kernel : sorting.chaff;
    left = Math.min(left, basket - 0.67, sorting.chute - 0.55, sorting.flight ? sample - 0.2 : sorting.chute);
    right = Math.max(right, basket + 0.67, sorting.chute + 0.55, sorting.flight ? sample + 0.2 : sorting.chute);
    top = 4.05;
  }
  return {
    x: (left + right) / 2,
    y: (top - 0.85) / 2,
    span: Math.max(5.5, (right - left) * 1.16 + 0.95, (top + 2.1) * aspect),
  };
}

// The seed archive's card catalogue: a floor-standing cabinet of small drawers behind the bay
// drawer the gardeners work free. The working drawer slides out of an open slot at its bay's height,
// so it always reads as pulled from the cabinet instead of floating in front of the glass.
export const cabinetFrame = {
  left: handle.x - 0.25,
  right: handle.x + 1.15,
  front: -0.3,
  back: -1.15,
  floor: 0,
  top: 3.3,
};
const columns = 3,
  rowHeight = 0.37,
  firstRow = 0.16;
const rows = Math.floor((cabinetFrame.top - 0.1 - firstRow) / rowHeight);

export type Front = { x0: number; x1: number; y0: number; y1: number };
export const catalogueFronts: Front[] = Array.from({ length: rows * columns }, (_, i) => {
  const col = i % columns,
    row = Math.floor(i / columns),
    width = (cabinetFrame.right - cabinetFrame.left) / columns;
  return {
    x0: cabinetFrame.left + col * width,
    x1: cabinetFrame.left + (col + 1) * width,
    y0: firstRow + row * rowHeight,
    y1: firstRow + (row + 1) * rowHeight,
  };
});

// The space the bay drawer occupies when it sits home at `height`, matching its body in workshop.ts.
export const drawerSlot = (height: number): Front => ({
  x0: handle.x + 0.26 - 0.45,
  x1: handle.x + 0.26 + 0.45,
  y0: height - 0.18 - 0.165,
  y1: height - 0.18 + 0.165,
});

const overlap = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0);
// A front is left out where it would cut through the bay drawer's slot.
export const opensFor = (front: Front, height: number) => {
  const slot = drawerSlot(height);
  return overlap(front.x0, front.x1, slot.x0, slot.x1) > 0.04 && overlap(front.y0, front.y1, slot.y0, slot.y1) > 0.04;
};

export function archiveCabinet(
  parent: T.Object3D,
  m: { carcass: T.Material; front: T.Material; hollow: T.Material; brass: T.Material; paper: T.Material },
) {
  const unit = new T.BoxGeometry(),
    knob = new T.SphereGeometry(1, 12, 8);
  const cabinet = new T.Group();
  parent.add(cabinet);
  const piece = (geo: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const body = new T.Mesh(geo, mat);
    body.position.set(x, y, z);
    body.scale.set(w, h, d);
    cabinet.add(body);
    return body;
  };
  const { left, right, front, back, top } = cabinetFrame,
    cx = (left + right) / 2,
    depth = front - back,
    cz = (front + back) / 2;
  // Carcass: dark interior, sides, top and a plinth, so open slots read as depth.
  piece(unit, m.hollow, cx, top / 2, back + 0.03, right - left, top, 0.06);
  for (const x of [left - 0.04, right + 0.04]) piece(unit, m.carcass, x, top / 2, cz, 0.08, top + 0.04, depth + 0.04);
  piece(unit, m.carcass, cx, top + 0.05, cz + 0.02, right - left + 0.2, 0.1, depth + 0.1);
  piece(unit, m.carcass, cx, 0.07, cz + 0.03, right - left + 0.08, 0.14, depth + 0.02);
  const fronts = catalogueFronts.map((f) => {
    const face = new T.Group();
    face.position.set((f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2, front);
    cabinet.add(face);
    const w = f.x1 - f.x0 - 0.035,
      h = f.y1 - f.y0 - 0.035;
    for (const [geo, mat, x, y, z, sw, sh, sd] of [
      [unit, m.front, 0, 0, -0.03, w, h, 0.06],
      [unit, m.paper, 0, h * 0.22, 0.004, w * 0.42, h * 0.2, 0.012],
      [knob, m.brass, 0, -h * 0.14, 0.02, 0.028, 0.028, 0.02],
    ] as const) {
      const body = new T.Mesh(geo, mat);
      body.position.set(x, y, z);
      body.scale.set(sw, sh, sd);
      face.add(body);
    }
    return { face, front: f };
  });
  let shown = NaN;
  return {
    // Opens the slot for the bay drawer at `height`; every other drawer stays shut.
    setBay(height: number) {
      if (height === shown) return;
      shown = height;
      for (const { face, front: f } of fronts) face.visible = !opensFor(f, height);
    },
  };
}

// The archive bay's back wall: a brick wainscot with a timber sill, then glazing bars and faintly
// tinted glass to the roof beam. The city still shows through, but the bay reads as a room.
export const archiveWall = { z: -2.02, left: -5.8, right: 5.8, sill: 1.15, beam: 4.95, bay: 0.97 };

export function archiveBackWall(
  parent: T.Object3D,
  m: { brick: T.Material; sill: T.Material; bar: T.Material; glass: T.Material },
) {
  const unit = new T.BoxGeometry();
  const wall = new T.Group();
  parent.add(wall);
  const piece = (mat: T.Material, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const body = new T.Mesh(unit, mat);
    body.position.set(x, y, z);
    body.scale.set(w, h, d);
    wall.add(body);
    return body;
  };
  const { z, left, right, sill, beam, bay } = archiveWall,
    width = right - left,
    cx = (left + right) / 2;
  piece(m.brick, cx, sill / 2, z, width, sill, 0.22);
  piece(m.sill, cx, sill + 0.04, z + 0.06, width + 0.1, 0.08, 0.34);
  const glass = piece(m.glass, cx, (sill + beam) / 2, z, width, beam - sill, 0.02);
  glass.renderOrder = 1;
  for (const y of [sill + 0.12, (sill + beam) / 2, beam - 0.06]) piece(m.bar, cx, y, z + 0.03, width, 0.07, 0.07);
  const count = Math.round(width / bay);
  for (let i = 0; i <= count; i++) piece(m.bar, left + (i * width) / count, (sill + beam) / 2, z + 0.03, 0.06, beam - sill, 0.07);
  return wall;
}
