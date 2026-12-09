import * as T from 'three';

// Build the specimen once. Petals, calyces and leaflets share its vertex-coloured mesh.
function growLupin() {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [], uv: number[] = [];
  const ink = new T.Color();
  const vertex = (x: number, y: number, z: number, color: number, shade: number, across = 0, along = 0) => {
    uv.push(across, along);
    positions.push(x, y, z);
    ink.setHex(color).multiplyScalar(shade);
    colors.push(ink.r, ink.g, ink.b);
  };
  function stem(a: T.Vector3, b: T.Vector3, width: number) {
    const base = positions.length / 3;
    const up = b.clone().sub(a).normalize();
    const right = new T.Vector3(0, 0, 1).cross(up).normalize();
    const front = up.clone().cross(right);
    for (const [end, p] of [a, b].entries()) {
      for (let j = 0; j < 6; j++) {
        const angle = j * Math.PI / 3, radius = width * (end ? .73 : 1);
        const v = p.clone().addScaledVector(right, radius * Math.cos(angle)).addScaledVector(front, radius * Math.sin(angle));
        vertex(v.x, v.y, v.z, 0x657f53, .85 + .13 * Math.sin(angle));
      }
    }
    for (let j = 0; j < 6; j++) {
      const i = base + j, next = base + (j + 1) % 6;
      indices.push(i, next, i + 6, i + 6, next, next + 6);
    }
  }
  function blade(p: T.Vector3, yaw: number, width: number, length: number, rise: number,
    fold: number, color: number, petal: boolean) {
    const base = positions.length / 3;
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    for (let j = 0; j <= 8; j++) {
      const t = j / 8;
      const profile = petal ? Math.sin(t * Math.PI) ** .52 * (.48 + .8 * t) : Math.sin(t * Math.PI) ** .83;
      for (const k of [-1, -.38, 0, .38, 1]) {
        const x = k * width * (.015 + profile);
        const z = length * t + Math.abs(k) ** 1.7 * fold * profile;
        const y = rise * t + Math.sin(t * Math.PI) * Math.abs(rise) * .25 -
          (petal ? k * k * width * .42 : Math.abs(k) * width * .55) * profile;
        vertex(p.x + x * cos + z * sin, p.y + y, p.z - x * sin + z * cos, color,
          (petal ? .61 + .55 * t : .72 + .24 * t) + (k === 0 ? .17 : k * .06), k, t);
      }
    }
    for (let j = 0; j < 8; j++) for (let k = 0; k < 4; k++) {
      const i = base + j * 5 + k;
      indices.push(i, i + 5, i + 1, i + 1, i + 5, i + 6);
    }
  }
  for (const [index, [x, z, height, lean]] of [[0, 0, 2.04, .14], [-.27, .04, 1.48, -.19], [.23, -.15, 1.21, .16]].entries()) {
    const center = (t: number) => new T.Vector3(x + lean * t * t, t * height, z + .075 * t * t);
    stem(center(0), center(.57), .028);
    stem(center(.57), center(1), .021);
    for (let j = 0; j < 6; j++) {
      const angle = index + j * 2.4;
      const start = center(.08 + j * .046);
      const tip = start.clone().add(new T.Vector3(Math.sin(angle) * .24, .15, Math.cos(angle) * .24));
      stem(start, tip, .012);
      for (let k = 0; k < 8; k++) {
        const yaw = angle + (k - 3.5) * .59;
        const span = .24 + .14 * Math.sin((k + .5) * Math.PI / 8);
        blade(tip, yaw, .042, span, .11 + .06 * Math.cos(k), -.026, k % 2 ? 0x52805c : 0x739569, false);
      }
    }
    const count = index ? 25 : 43;
    for (let j = 0; j < count; j++) {
      const t = j / (count - 1), yaw = j * 2.4 + index;
      const root = center(.41 + t * .58);
      const size = (1 - .72 * t ** 1.8) * (index ? .81 : 1);
      blade(root, yaw, .045 * size, .105 * size, .035 * size, .014 * size, 0x77805e, false);
      const base = root.add(new T.Vector3(.078 * size * Math.sin(yaw), .025 * size, .078 * size * Math.cos(yaw)));
      const pale = t > .82 ? 0xb8abca : j % 3 ? 0x9980b9 : 0x8b73ad;
      blade(base, yaw, .102 * size, .068 * size, .135 * size, .074 * size, pale, true);
      for (const side of [-1, 1]) blade(base, yaw + side * .36, .049 * size, .15 * size,
        .038 * size, .041 * size, j % 3 ? 0x74558d : 0x82649d, true);
      blade(base, yaw, .027 * size, .114 * size, .075 * size, .016 * size, 0xe6cfb4, true);
    }
  }
  const mesh = new T.BufferGeometry();
  mesh.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  mesh.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  mesh.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  return mesh;
}
export const lupinGeometry = growLupin();
const skin = new T.MeshStandardMaterial({ vertexColors: true, roughness: .76, side: T.DoubleSide });
skin.onBeforeCompile = shader => {
  shader.vertexShader = 'varying vec2 bladeCoord;\n' + shader.vertexShader;
  shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n bladeCoord=uv;');
  shader.fragmentShader = 'varying vec2 bladeCoord;\n' + shader.fragmentShader;
  shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
    #include <color_fragment>
    float midrib=1.-smoothstep(.012,.065,abs(bladeCoord.x));
    float phase=bladeCoord.y*38.-abs(bladeCoord.x)*(6.+bladeCoord.y*3.);
    float veins=smoothstep(.82,.99,cos(phase))*smoothstep(.03,.16,abs(bladeCoord.x));
    float mask=smoothstep(.03,.18,bladeCoord.y)*(1.-smoothstep(.82,1.,bladeCoord.y));
    diffuseColor.rgb*=1.+mask*(.19*midrib-.15*veins);
  `);
};
export function lupinPlant() {
  const bloom = new T.InstancedMesh(lupinGeometry, skin, 1);
  bloom.castShadow = true;
  return bloom;
}
