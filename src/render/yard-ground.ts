import * as T from 'three';
import { junctions, lines } from '../campaign/expeditions/rail-grid.ts';
import type { RoofKit } from './roof-kit.ts';

export function railClearance(x: number, z: number) {
  let nearest = Infinity;
  for (const [a, b] of lines) {
    const [ax, az] = junctions[a],
      [bx, bz] = junctions[b];
    const dx = bx - ax,
      dz = bz - az;
    const t = T.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    nearest = Math.min(nearest, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return nearest;
}

export function yardGround(parent: T.Group, kit: RoofKit) {
  const geometry = new T.PlaneGeometry(110, 85, 220, 170);
  geometry.rotateX(-Math.PI / 2).translate(0, 0, 7);
  const p = geometry.attributes.position;
  const shoulders = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      d = railClearance(x, z);
    const shoulder = 1 - T.MathUtils.smoothstep(d, 0.93, 1.72);
    p.setY(i, -0.106 + shoulder * 0.073);
    shoulders[i] = d;
  }
  geometry.computeVertexNormals();
  geometry.setAttribute('railDistance', new T.BufferAttribute(shoulders, 1));
  const mat = new T.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.78,
    normalMap: kit.railBallast.normalMap,
    normalScale: new T.Vector2(0.4, 0.4),
  });
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) * 0.28, p.getZ(i) * 0.28);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.paving = { value: kit.yardSetts };
    shader.uniforms.aggregate = { value: kit.railBallast.map };
    shader.vertexShader =
      'attribute float railDistance; varying float shoulderDist; varying vec2 yardCoord;\n' +
      shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n shoulderDist=railDistance; yardCoord=position.xz;',
    );
    shader.fragmentShader =
      'uniform sampler2D paving, aggregate; varying float shoulderDist; varying vec2 yardCoord;\n' +
      shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      vec2 xy=yardCoord;
      vec3 stone=texture2D(paving, xy/3.1).rgb;
      vec3 grit=texture2D(aggregate, xy*.69).rgb;
      float grain=dot(grit,vec3(.30,.58,.12));
      float bay=.5+.5*sin(xy.x*.26+cos(xy.y*.32))*cos(xy.y*.19+xy.x*.11);
      float edge=shoulderDist+.22*sin(xy.x*2.5+xy.y*3.8)+.9*(grain-.17);
      float ballast=1.-smoothstep(1.22,1.86,edge);
      vec3 ash=mix(grit,vec3(grain),.64)*vec3(.76,.77,.76)*(.89+bay*.22);
      float damp=smoothstep(.41,.89,bay+grain*.20);
      stone=mix(vec3(dot(stone,vec3(.30,.58,.12))),stone,.78)*.88;
      vec3 setts=stone*mix(vec3(.91,.98,1.03),vec3(.69,.75,.75),damp);
      diffuseColor.rgb*=mix(setts,ash,ballast);
    `,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\nroughnessFactor=mix(.90,mix(.45,.76,ballast),damp);',
    );
  };
  parent.add(new T.Mesh(geometry, mat));

  // Real chips catch the light on the sloping ballast shoulders. All 21 beds share a draw.
  let seed = 1374;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const count = 230 * lines.length;
  const chips = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, flatShading: true }),
    count,
  );
  const transform = new T.Object3D(),
    color = new T.Color();
  let index = 0;
  for (const [a, b] of lines) {
    const [x, z] = junctions[a],
      [ex, ez] = junctions[b],
      dx = ex - x,
      dz = ez - z,
      len = Math.hypot(dx, dz);
    for (let j = 0; j < 230; j++) {
      const t = random(),
        offset = (j % 2 ? 1 : -1) * (0.7 + random() * 0.94),
        size = 0.023 + random() * 0.055;
      transform.position.set(
        x + t * dx + (offset * dz) / len,
        -0.043 - 0.05 * Math.max(0, Math.abs(offset) - 1),
        z + t * dz - (offset * dx) / len,
      );
      transform.scale.set(size * (1 + random()), size * 0.51, size);
      transform.rotation.set(random(), random() * 6, random() * 0.32);
      transform.updateMatrix();
      chips.setMatrixAt(index, transform.matrix);
      color.setHSL(0.072 + random() * 0.033, 0.07 + random() * 0.12, 0.2 + random() * 0.17, T.SRGBColorSpace);
      chips.setColorAt(index++, color);
    }
  }
  parent.add(chips);
}
