import * as T from 'three';
import { species } from '../campaign/expeditions/pollinator.ts';
import { railClearance } from './yard-ground.ts';

type Plant = { x: number; z: number; span: number };
function noise(i: number) {
  const n = Math.sin(i * 91.734 + 2.83) * 43758.5453;
  return n - Math.floor(n);
}

// Plant in drifts between the six radial paths. The press has a clear apron around it.
export function nurseryPlanting(): Plant[] {
  const plants: Plant[] = [];
  for (let i = 0; i < 3600; i++) {
    const x = (noise(i * 3) - 0.5) * 62;
    const z = (noise(i * 3 + 1) - 0.5) * 59;
    if (Math.hypot(x, z) < 5.3 || (x > 0 && x < 19 && Math.abs(z - 1) < 2.6)) continue;
    const encroaches = species.some(f => {
      const length = Math.hypot(f.x, f.z);
      const along = (x * f.x + z * f.z) / length;
      const across = Math.abs((x * f.z - z * f.x) / length);
      return along > 0 && along < length + 6 && across < (along > length - 6 ? 5.5 : 2.3);
    });
    if (encroaches) continue;
    const drift = Math.sin(x * .36 + Math.sin(z * .5)) + Math.cos(z * .38 + x * .15);
    if (drift < -.25) continue;
    plants.push({ x, z, span: .42 + .37 * noise(i + 22) + .25 * drift });
  }
  return plants;
}

export function vergePlanting(): Plant[] {
  const plants: Plant[] = [];
  for (let i = 0; i < 4400; i++) {
    const x = -52 + 102 * noise(3 * i), z = -32 + 78 * noise(3 * i + 1);
    const gap = railClearance(x, z);
    if (gap < 1.76 || gap > 2.7 || Math.sin(z * .62 + x * .45) < -.3) continue;
    plants.push({ x, z, span: .18 + noise(3 * i + 2) * .26 });
  }
  return plants;
}

// One folded blade has a lighter midrib and two drooping margins. All leaves share one draw.
export function plantDrifts(parent: T.Group, plants: Plant[], rail: boolean) {
  const geometry = new T.BufferGeometry();
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  for (let j = 0; j <= 7; j++) {
    const t = j / 7;
    const width = .013 + Math.sin(Math.PI * t) ** .87 * (rail ? .075 : .205);
    const rise = .88 * Math.sin(t * 2.13) - .16 * t * t;
    for (const k of [-1, 0, 1]) {
      positions.push(k * width, rise - Math.abs(k) * width * .52, t * t * .78);
      const light = .48 + .3 * t + (k === 0 ? .21 : k * .08);
      colors.push(light * .94, light, light * .86);
    }
    if (j === 7) break;
    for (let k = 0; k < 2; k++) {
      const a = j * 3 + k;
      indices.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
    }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .69 });
  const time = { value: 0 }, wake = { value: new T.Vector2(1000, 1000) };
  material.onBeforeCompile = shader => {
    shader.uniforms.breeze = time;
    shader.uniforms.wingCenter = wake;
    shader.vertexShader = 'uniform float breeze; uniform vec2 wingCenter;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec2 root = instanceMatrix[3].xz;
      float tip = position.z;
      float gust = sin(root.x*.31+root.y*.44-breeze*1.65);
      float wash = (1.-smoothstep(.4,3.8,distance(root,wingCenter)))*sin(breeze*11.+length(root-wingCenter));
      transformed.x += (.12*gust+.25*wash)*tip*tip;
      transformed.y += (.045*gust-.13*abs(wash))*tip;
    `);
  };
  const leaves = new T.InstancedMesh(geometry, material, plants.length * 8);
  const pose = new T.Object3D(), tint = new T.Color();
  plants.forEach(({ x, z, span }, i) => {
    for (let j = 0; j < 8; j++) {
      const n = i * 8 + j, age = noise(n);
      pose.position.set(x, rail ? -.08 : -.51, z);
      pose.rotation.set(.12 + .4 * age, j * 2.4 + i * 1.68, 0, 'YXZ');
      pose.scale.setScalar(span * (.66 + .64 * age));
      pose.updateMatrix();
      leaves.setMatrixAt(n, pose.matrix);
      tint.setHSL(.19 + .061 * noise(i), .22 + age * .22, .28 + .15 * age, T.SRGBColorSpace);
      leaves.setColorAt(n, tint);
    }
  });
  leaves.receiveShadow = true;
  leaves.layers.set(2);
  parent.add(leaves);
  return (clock: number, x = 1000, z = 1000) => {
    time.value = clock;
    wake.value.set(x, z);
  };
}
