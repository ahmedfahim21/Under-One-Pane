import * as T from 'three';
export const palette = { seed: 0xd69c6f, fan: 0x85abad, light: 0xf3d7a0, dark: 0x18383b, leaf: 0x80b65e };
export const scene = new T.Scene();
scene.background = new T.Color(0x6a9194);
scene.fog = new T.FogExp2(0x647179, 0.039);
scene.add(new T.HemisphereLight(0xafc4df, 0x38404b, 0.93));
export const sunlight = new T.DirectionalLight(0xffe3bd, 2.4);
sunlight.position.set(-5, 12, 6);
scene.add(sunlight);
const fill = new T.DirectionalLight(0xe2b68a, 0.85);
fill.position.set(6, 5, -6);
scene.add(fill);

export const material = (color: number, roughness = 0.86) => new T.MeshStandardMaterial({ color, roughness });
export const paint = {
  slate: material(0x345860),
  edge: material(0x496d6d),
  plaster: material(0x38585c),
  decking: [0x806951, 0x8e795a, 0x937e5f, 0x746149].map((c) => material(c)),
  steel: material(0x365952, 0.55),
  cream: material(0xd8c5a0),
  clay: material(0xc47854),
  soil: material(0x472f26),
  glass: material(0x487b71, 0.45),
  leaves: material(palette.leaf),
};
export function box(
  parent: T.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: T.Material,
) {
  const obj = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
  obj.position.set(x, y, z);
  // Map each face at a consistent physical scale, including adjoining deck boards.
  const uv = obj.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const face = Math.floor(i / 4);
    const horizontal = face < 2 ? d : w;
    const vertical = face === 2 || face === 3 ? d : h;
    uv.setXY(
      i,
      (uv.getX(i) * horizontal + (face < 2 ? z : x) - horizontal / 2) / 2.4,
      (uv.getY(i) * vertical + (face === 2 || face === 3 ? -z : y) - vertical / 2) / 2.4,
    );
  }
  parent.add(obj);
  return obj;
}

export function cylinder(
  parent: T.Object3D,
  a: number,
  b: number,
  h: number,
  x: number,
  y: number,
  z: number,
  mat: T.Material,
) {
  const obj = new T.Mesh(new T.CylinderGeometry(a, b, h, 24), mat);
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}

export function ball<M extends T.Material>(
  parent: T.Object3D,
  radius: number,
  x: number,
  y: number,
  z: number,
  mat: M,
) {
  const obj = new T.Mesh(new T.SphereGeometry(radius, 16, 10), mat);
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}

export const random = (i: number) => {
  const n = Math.sin(i * 117.37 + 22.1) * 43758.5453;
  return n - Math.floor(n);
};
export function ringIn(root: T.Group, x: number, z: number, color: number, radius: number) {
  const tile = new T.Mesh(
    new T.RingGeometry(radius - 0.047, radius, 34),
    new T.MeshBasicMaterial({ color, side: T.DoubleSide }),
  );
  tile.rotation.x = -Math.PI / 2;
  tile.position.set(x, 0.023, z);
  root.add(tile);
  return tile;
}

export function beamIn(root: T.Group, x: number, z: number, light: T.Material) {
  box(root, 0.058, 0.71, 0.058, x, 0.35, z, paint.steel);
  box(root, 0.22, 0.2, 0.22, x, 0.79, z, light);
  box(root, 0.25, 0.066, 0.25, x, 0.9, z, paint.steel);
}
