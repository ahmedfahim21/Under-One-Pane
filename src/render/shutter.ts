import * as T from 'three';
import { crankSpot, footholds, leafHeight, ladderLane, planterSpots } from '../campaign/shutter/footholds.ts';
import { seatAge } from './mechanical-motion.ts';
import { runnerBean } from './garden.ts';
import { ball, box, material, paint, palette, random, ringIn } from './scenery.ts';
export function makeShutterWorld(slats: T.Group, leaf: T.Group, crank: T.Group) {
  const group = new T.Group();
  const nightGlass = material(0x376960, 0.32);
  const rail = material(0x31534c, 0.47);
  box(group, 13.22, 0.42, 5.35, -0.24, -0.25, 0, paint.slate);
  for (let i = 0; i < 19; i++) {
    box(group, 0.66, 0.05, 5.1, -6.37 + i * 0.684, -0.025, 0, paint.decking[i % 4]);
  }
  box(group, 6.7, 0.16, 0.1, 1.92, 0.56, -2.44, rail);
  box(group, 6.7, 0.16, 0.1, 1.92, 3.23, -2.44, rail);
  for (let i = 0; i < 8; i++) {
    const x = -1.31 + i * 0.93;
    box(group, 0.1, 3.21, 0.12, x, 1.63, -2.44, rail);
    if (i < 7) {
      box(group, 0.81, 1.11, 0.07, x + 0.465, 2.53, -2.43, nightGlass);
      box(group, 0.81, 1.11, 0.07, x + 0.465, 1.28, -2.43, nightGlass);
    }
  }
  const raisedDeck = box(group, 1.22, 0.11, 1.0, 1.62, 1.595, ladderLane, paint.cream);
  raisedDeck.receiveShadow = true;
  for (const x of [1.1, 2.13]) box(group, 0.1, 1.6, 0.1, x, 0.8, -1, rail);
  const movingPanel = new T.Group();
  slats.position.set(1.6, 1.81, -1.4);
  movingPanel.add(slats);
  group.add(movingPanel);
  const footholdMeshes = footholds.map((spot) => {
    const visual = leaf.clone(true);
    visual.position.set(spot.x, spot.y - leafHeight, ladderLane);
    group.add(visual);
    const target = ball(group, 0.14, spot.socketX, spot.socketY + 0.11, ladderLane, paint.clay);
    return { visual, target, scale: visual.scale.x };
  });
  crank.position.set(crankSpot.x, 0, crankSpot.z - 0.18);
  group.add(crank);
  // Floor rings guide play; they go once the chapter is won.
  const marks = [ringIn(group, crankSpot.x, crankSpot.z, palette.fan, 0.78)];
  // Riveted latch and swinging dog sit on the right jamb, within the landing's reach.
  const jambX = 2.12;
  box(group, 0.1, 0.81, 0.12, jambX, 1.99, -1.07, rail);
  box(group, 0.23, 0.3, 0.065, jambX, 2.1, -0.978, paint.steel);
  for (const y of [2.01, 2.2])
    for (const x of [-0.074, 0.074]) {
      const rivet = ball(group, 0.018, jambX + x, y, -0.938, paint.cream);
      rivet.scale.z = 0.42;
    }
  const dog = new T.Group();
  dog.position.set(jambX, 2.11, -0.921);
  group.add(dog);
  box(dog, 0.25, 0.052, 0.056, -0.085, 0, 0, paint.steel);
  box(dog, 0.046, 0.091, 0.058, -0.195, 0.021, 0, paint.steel);
  const keeper = ball(dog, 0.035, 0, 0, 0.04, material(0xe4a35d));
  keeper.scale.z = 0.52;
  dog.rotation.z = -0.82;
  keeper.material.emissive.setHex(0x825030);
  keeper.material.emissiveIntensity = 0.7;
  // A spring pin travels into the keeper as the dog takes its weight.
  const pin = box(group, 0.24, 0.052, 0.055, jambX + 0.11, 2.02, -0.907, paint.cream);
  const seated = seatAge();
  const setKeeper = (secured: boolean, dt: number, rattle: number) => {
    const age = seated(secured, dt);
    const swing = secured ? T.MathUtils.smoothstep(age, 0, 0.22) : 0;
    const pinTravel = secured ? T.MathUtils.smoothstep(age, 0.11, 0.28) : 0;
    const rebound = age >= 0.22 && age < 0.62
      ? Math.sin((age - 0.22) * 26) * Math.exp(-(age - 0.22) * 10)
      : 0;
    dog.rotation.x = rattle + rebound * 0.065;
    dog.rotation.z = -0.82 * (1 - swing) + rebound * 0.13;
    pin.position.x = jambX + 0.11 - pinTravel * 0.13;
    keeper.material.color.setHex(pinTravel > 0.82 ? 0xbce1a4 : 0xe4a35d);
    keeper.material.emissiveIntensity = 0.7 + 0.55 * Math.max(0, rebound);
  };
  marks.push(
    ringIn(group, planterSpots.seed.x, planterSpots.seed.z, palette.seed, 0.55),
    ringIn(group, planterSpots.fan.x, planterSpots.fan.z, palette.fan, 0.55),
  );
  box(group, 0.96, 0.28, 0.66, 5.0, 0.14, 0.02, paint.clay);
  box(group, 0.87, 0.078, 0.58, 5.0, 0.32, 0.02, paint.soil);
  const sprouts = [-0.29, 0, 0.29].map((x, i) => {
    const plant = runnerBean(83 + i);
    plant.position.set(5 + x, 0.35, 0.02);
    group.add(plant);
    return plant;
  });
  const label = document.createElement('canvas');
  label.width = 512;
  label.height = 256;
  const ink = label.getContext('2d');
  if (!ink) throw new Error('Could not paint the garden label');
  ink.fillStyle = '#d5bd92';
  ink.fillRect(0, 0, 512, 256);
  ink.fillStyle = '#324236';
  ink.font = 'italic 60px Georgia';
  ink.fillText('Runner beans', 23, 86);
  ink.font = '35px Georgia';
  ink.fillText('Mrs. Sen    ·    4th floor', 22, 152);
  ink.fillRect(25, 181, 457, 2);
  const paper = new T.CanvasTexture(label);
  paper.colorSpace = T.SRGBColorSpace;
  const tag = new T.Mesh(
    new T.PlaneGeometry(0.57, 0.285),
    new T.MeshStandardMaterial({ map: paper, side: T.DoubleSide }),
  );
  tag.position.set(5.31, 0.57, 0.18);
  tag.rotation.set(-0.14, 0.78, 0.08);
  group.add(tag);
  box(group, 0.035, 0.47, 0.036, 5.3, 0.34, 0.18, paint.decking[0]);
  // A split seed coat, pale seam and bent plumule read clearly at macro distance.
  const bean = new T.Group();
  group.add(bean);
  bean.position.set(5, 0.36, 0.11);
  const shellMat = material(0xb58072, 0.46);
  shellMat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 seedSurface;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n seedSurface=position;',
      );
    shader.fragmentShader =
      `varying vec3 seedSurface;
      float grainHash(vec3 p){return fract(sin(dot(p,vec3(31.7,73.1,59.3)))*43758.5453);}
      float grain(vec3 p){
        vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(mix(grainHash(i),grainHash(i+vec3(1,0,0)),f.x),mix(grainHash(i+vec3(0,1,0)),grainHash(i+vec3(1,1,0)),f.x),f.y),
          mix(mix(grainHash(i+vec3(0,0,1)),grainHash(i+vec3(1,0,1)),f.x),mix(grainHash(i+vec3(0,1,1)),grainHash(i+vec3(1)),f.x),f.y),f.z);
      }
` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec3 uvw=seedSurface*vec3(89.,116.,118.);
      float blotch=grain(uvw+grain(uvw*2.8)*1.4)*.78+grain(uvw*4.7)*.22;
      diffuseColor.rgb=mix(vec3(.38,.19,.155),vec3(.065,.037,.056),smoothstep(.51,.61,blotch));
      diffuseColor.rgb*=.88+.22*grain(uvw*17.);`,
    );
  };
  const shellParts = [-1, 1].map((side) => {
    const pivot = new T.Group();
    bean.add(pivot);
    pivot.position.y = 0.036;
    const geometry = new T.SphereGeometry(1, 40, 30, side === 1 ? Math.PI / 2 : -Math.PI / 2, Math.PI);
    const pos = geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      pos.setXYZ(i, x * 0.042 - 0.012 * (1 - z * z), y * (0.032 + 0.005 * z), z * 0.076);
    }
    geometry.computeVertexNormals();
    const half = new T.Mesh(geometry, shellMat);
    half.castShadow = half.receiveShadow = true;
    pivot.add(half);
    const cotyledon = ball(pivot, 0.043, -0.01, 0, 0, material(0xc9af7f));
    cotyledon.scale.set(0.052, 0.69, 1.63);
    return pivot;
  });
  const grains = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), material(0x544337), 160);
  const transform = new T.Object3D();
  for (let i = 0; i < grains.count; i++) {
    transform.position.set(
      5 + (random(i + 41) - 0.5) * 0.83,
      0.36 + random(i + 310) * 0.008,
      (random(i + 71) - 0.5) * 0.53,
    );
    const r = 0.003 + random(i + 967) * 0.009;
    transform.scale.set(r * 1.6, r * 0.68, r);
    transform.rotation.set(random(i) * 2, random(i + 1) * 4, 0);
    transform.updateMatrix();
    grains.setMatrixAt(i, transform.matrix);
    grains.setColorAt(i, new T.Color().setHSL(0.065, 0.13, 0.34 + random(i + 31) * 0.32));
  }
  grains.receiveShadow = grains.castShadow = true;
  group.add(grains);
  const shoot = new T.Group();
  bean.add(shoot);
  const shootPath = new T.CatmullRomCurve3([
    new T.Vector3(0, 0.018, 0),
    new T.Vector3(0.008, 0.08, 0.012),
    new T.Vector3(-0.016, 0.14, 0.004),
    new T.Vector3(-0.052, 0.128, 0.008),
  ]);
  shoot.add(new T.Mesh(new T.TubeGeometry(shootPath, 18, 0.009, 8, false), material(0x8b9d54)));
  const folded = ball(shoot, 0.024, -0.053, 0.12, 0.008, material(0x69874a));
  folded.scale.set(0.48, 1.1, 0.68);
  // A propagation flat sits flush with the back edge of the latch platform, under the leaking slat.
  const trayX = 1.63,
    trayZ = ladderLane - 0.31,
    trayTop = 1.672;
  box(group, 0.87, 0.022, 0.34, trayX, trayTop - 0.011, trayZ, paint.clay);
  for (let col = 0; col < 5; col++)
    for (let row = 0; row < 2; row++) {
      box(
        group,
        0.146,
        0.009,
        0.136,
        trayX + (col - 2) * 0.16,
        trayTop + 0.002,
        trayZ + (row - 0.5) * 0.15,
        paint.soil,
      );
    }
  const drops = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshStandardMaterial({ color: 0xb4d2d2, roughness: 0.24, transparent: true, opacity: 0.74 }),
    36,
  );
  const rings = new T.InstancedMesh(
    new T.TorusGeometry(1, 0.045, 5, 26),
    new T.MeshBasicMaterial({ color: 0x9acabf, transparent: true, opacity: 0.52, depthWrite: false }),
    5,
  );
  drops.frustumCulled = rings.frustumCulled = false;
  group.add(drops, rings);
  function seepage(clock: number, opening: number, secured: boolean) {
    drops.visible = rings.visible = !secured;
    if (secured) return;
    for (let i = 0; i < drops.count; i++) {
      const t = (clock * (1.07 + random(i) * 0.46) + random(i + 641)) % 1,
        x = 1.54 + (random(i + 86) - 0.5) * 0.52;
      const fall = 2.55 + opening * 0.35 - trayTop;
      transform.position.set(x + t * 0.08, trayTop + (1 - t * t) * fall, trayZ - 0.22 + t * 0.22);
      transform.rotation.set(0, 0, 0.05);
      transform.scale.set(0.005, 0.008 + t * 0.028, 0.005);
      transform.updateMatrix();
      drops.setMatrixAt(i, transform.matrix);
    }
    for (let i = 0; i < rings.count; i++) {
      const t = (clock * 0.93 + random(i + 173)) % 1;
      transform.position.set(
        trayX + (random(i + 34) - 0.5) * 0.51,
        trayTop + 0.009,
        trayZ + (random(i + 61) - 0.5) * 0.12,
      );
      transform.rotation.set(-Math.PI * 0.5, 0, 0);
      transform.scale.setScalar(0.012 + 0.066 * t);
      transform.updateMatrix();
      rings.setMatrixAt(i, transform.matrix);
    }
    drops.instanceMatrix.needsUpdate = rings.instanceMatrix.needsUpdate = true;
  }
  return {
    group,
    footholdMeshes,
    movingPanel,
    setKeeper,
    sprouts,
    crank,
    bean,
    shellParts,
    shoot,
    seepage,
    marks,
  };
}
