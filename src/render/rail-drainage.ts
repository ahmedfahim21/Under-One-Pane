import * as T from 'three';
import type { RoofKit } from './roof-kit.ts';
import { junctions, lines } from '../campaign/expeditions/rail-grid.ts';

// The inspection route doubles as the greenhouse heating main. Trapped condensate runs
// into open gullies; the air vents feather when the corresponding feeder comes live.
export function railDrainage(parent: T.Group, kit: RoofKit) {
  const { group, box, drum, mats: m } = kit;
  const roots: T.Group[] = [];
  const edges = [0, 4, 7, 9, 14, 17];
  const water = new T.MeshStandardMaterial({ color: 0x566963, roughness: .16, metalness: .55 });
  const flow = { value: 0 };
  water.onBeforeCompile = shader => {
    shader.uniforms.flow = flow;
    shader.vertexShader = 'varying vec3 runnel;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n runnel=position;');
    shader.fragmentShader = 'varying vec3 runnel; uniform float flow;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      float ripple=cos(runnel.z*56.-flow*3.2+sin(runnel.x*4.));
      normal=normalize(normal+vec3(.024*ripple,0.,.065*ripple));
    `);
  };
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const plume = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  plume.addColorStop(0, 'rgba(232,233,220,.55)');
  plume.addColorStop(.42, 'rgba(209,222,216,.32)');
  plume.addColorStop(1, 'rgba(189,210,212,0)');
  ctx.fillStyle = plume;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new T.CanvasTexture(canvas);
  const puffs: T.Sprite[][] = [];
  for (const [i, edge] of edges.entries()) {
    const [a, b] = lines[edge], [ax, az] = junctions[a], [bx, bz] = junctions[b];
    const angle = Math.atan2(bx - ax, bz - az);
    const root = group(parent);
    root.rotation.y = angle;
    const offset = (i % 2 ? -1 : 1) * 3.3;
    root.position.set(ax + (bx - ax) * .35 + Math.cos(angle) * offset, -.098,
      az + (bz - az) * .35 - Math.sin(angle) * offset);
    roots.push(root);
    box(root, m.dark, 0, .03, 0, 1.1, .08, 6.3);
    box(root, water, 0, .087, 0, .84, .03, 5.98);
    for (const sign of [-1, 1]) {
      box(root, m.landingSlate, sign * .51, .10, 0, .18, .18, 6.45);
      box(root, m.wornSteel, 0, .10, sign * 3.1, 1.1, .18, .17);
    }
    const grate = new T.InstancedMesh(new T.BoxGeometry(1.04, .065, .105), m.iron, 12);
    const matrix = new T.Matrix4();
    for (let j = 0; j < 12; j++) grate.setMatrixAt(j, matrix.makeTranslation(0, .20, -2.82 + j * .18));
    root.add(grate);
    drum(root, m.wornSteel, .82, .16, -1.92, .39, .27);
    drum(root, m.copper, .82, .68, -1.92, .13, .96);
    drum(root, m.wornSteel, .82, 1.06, -1.92, .23, .12);
    const elbow = new T.Mesh(new T.TorusGeometry(.23, .105, 8, 14, Math.PI / 2), m.copper);
    elbow.position.set(.59, 1.14, -1.92);
    root.add(elbow);
    box(root, m.dark, .51, 1.37, -1.92, .18, .2, .22);
    puffs.push(Array.from({ length: 5 }, () => {
      const puff = new T.Sprite(new T.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
      root.add(puff);
      return puff;
    }));
    root.traverse(o => o.layers.set(2));
  }
  return (time: number, lit: number) => {
    flow.value = time;
    roots.forEach((_, i) => {
      const powered = !!(lit & (1 << edges[i]));
      const valve = powered ? .80 : Math.max(0, Math.cos(time * .74 + i * 2.4)) ** 2 * .44;
      puffs[i].forEach((puff, j) => {
        const age = (time * .58 + i * .37 + j / 5) % 1;
        puff.position.set(.47 - .62 * age, 1.36 + age * 1.35, -1.92 + age ** 2 * .58);
        puff.scale.setScalar(.12 + age * .98);
        puff.material.opacity = Math.sin(Math.PI * age) * valve;
      });
    });
  };
}
