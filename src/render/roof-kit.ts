import * as T from 'three';
import type { Surfaces } from './surfaces.ts';

export type RoofModels = Record<
  | 'fernery'
  | 'derrick'
  | 'regulator'
  | 'flowers'
  | 'reelProp'
  | 'housing'
  | 'frame'
  | 'branch'
  | 'blower'
  | 'pane'
  | 'lantern'
  | 'pipe'
  | 'cart'
  | 'seed'
  | 'fan',
  T.Object3D
>;
export function roofKit(s: Surfaces) {
  const cube = new T.BoxGeometry(),
    ball = new T.SphereGeometry(1, 14, 10),
    axle = new T.CylinderGeometry(1, 1, 1, 16);
  const coat = (color: number, metalness = 0.2) =>
    new T.MeshStandardMaterial({ color, metalness, roughness: 0.65 });
  const enamel = (color: number, metalness: number, roughness: number, relief: number) =>
    new T.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      normalMap: s.iron.normalMap,
      normalScale: new T.Vector2(relief, relief),
      roughnessMap: s.iron.roughnessMap,
    });
  const mats = {
    silk: new T.MeshStandardMaterial({
      map: s.silk,
      side: T.DoubleSide,
      alphaTest: 0.48,
      roughness: 0.82,
      metalness: 0,
    }),
    wood: new T.MeshStandardMaterial({ ...s.wood, color: 0xa99a83 }),
    iron: new T.MeshStandardMaterial({ ...s.iron, color: 0x51616a, metalness: 0.48 }),
    nurseryLoam: new T.MeshStandardMaterial({ ...s.nurseryLoam, color: 0x929781, normalScale: new T.Vector2(.65, .65) }),
    soil: new T.MeshStandardMaterial({ ...s.soil, color: 0x98918a, roughness: 0.95 }),
    brick: new T.MeshStandardMaterial({ ...s.brick, color: 0x9d8479 }),
    roofSlate: new T.MeshStandardMaterial({
      ...s.roofSlate, color: 0x767f88, roughness: 0.91, normalScale: new T.Vector2(0.6, 0.6),
    }),
    landingSlate: new T.MeshStandardMaterial({
      ...s.landingSlate, color: 0x9e9c94, roughness: 0.77, normalScale: new T.Vector2(0.7, 0.7),
    }),
    wornSteel: new T.MeshStandardMaterial({
      ...s.wornSteel, color: 0x9ca9aa, metalness: 0.46, roughness: 0.87, normalScale: new T.Vector2(0.42, 0.42),
    }),
    copper: enamel(0xbe885f, 0.56, 0.64, 0.46),
    paper: coat(0xe8d1a4),
    blue: enamel(0x53848b, 0.36, 0.7, 0.23),
    leaf: coat(0x63764d),
    dark: enamel(0x334649, 0.48, 0.74, 0.32),
    amber: new T.MeshStandardMaterial({ color: 0xffcc7b, emissive: 0xe9a557, emissiveIntensity: 0.56 }),
    water: new T.MeshPhysicalMaterial({ color: 0x66a6b0, roughness: 0.24, transparent: true, opacity: 0.59 }),
  };
  const metersPerTile = new Map<T.Material, number>([[mats.nurseryLoam, 2.7], [mats.roofSlate, 3], [mats.landingSlate, 2], [mats.wornSteel, 1.35]]);
  function body(
    parent: T.Object3D,
    g: T.BufferGeometry,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    parent.add(o);
    return o;
  }
  function box(
    p: T.Object3D,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const tile = metersPerTile.get(m);
    if (!tile) return body(p, cube, m, x, y, z, w, h, d);
    // Box faces share texel density in local metres even after rotating a roof pitch.
    const geometry = cube.clone();
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const face = Math.floor(i / 4);
      const horizontal = face < 2 ? d : w;
      const vertical = face === 2 || face === 3 ? d : h;
      uv.setXY(i, uv.getX(i) * horizontal / tile, uv.getY(i) * vertical / tile);
    }
    return body(p, geometry, m, x, y, z, w, h, d);
  }
  function oval(
    p: T.Object3D,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    return body(p, ball, m, x, y, z, w, h, d);
  }
  function drum(p: T.Object3D, m: T.Material, x: number, y: number, z: number, r: number, h: number) {
    return body(p, axle, m, x, y, z, r, h, r);
  }
  function group(p: T.Object3D) {
    const g = new T.Group();
    p.add(g);
    return g;
  }
  const ink = new Map<string, T.SpriteMaterial>();
  function label(p: T.Object3D) {
    const o = new T.Sprite();
    p.add(o);
    o.scale.set(2.8, 0.76, 1);
    return o;
  }
  function letter(o: T.Sprite, title: string, compact = false) {
    if (o.userData.title === title) return;
    const key = compact ? 'plate-' + title : title;
    let material = ink.get(key);
    if (!material) {
      const canvas = document.createElement('canvas');
      canvas.width = compact ? 96 : 384;
      canvas.height = 96;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw Error('Cannot draw the brass station plates');
      ctx.fillStyle = '#213334';
      ctx.fillRect(4, 9, canvas.width - 8, 78);
      ctx.strokeStyle = '#9f8863';
      ctx.strokeRect(7, 12, canvas.width - 14, 72);
      ctx.font = compact ? '52px Georgia' : '34px Georgia';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f1ddb6';
      ctx.fillText(title, canvas.width / 2, 49, canvas.width - 30);
      const map = new T.CanvasTexture(canvas);
      map.colorSpace = T.SRGBColorSpace;
      material = new T.SpriteMaterial({ map, transparent: true, depthWrite: false });
      ink.set(key, material);
    }
    o.material = material;
    o.userData.title = title;
  }
  return { railBallast: s.railBallast, yardSetts: s.setts, mats, box, oval, drum, group, label, letter };
}
export type RoofKit = ReturnType<typeof roofKit>;
