import * as T from 'three';

// Brass pollen that lifts off the gardeners when the pair gets something right.
// A fixed pool, drawn additively: a mote fades by darkening, so there is no sorting and no new geometry.

export interface Mote {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  tint: number;
}

export const POOL = 192;
const LIFT = 0.9,
  DRAG = 1.7;

export const newMote = (): Mote => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 1, life: 0, tint: 0 });

export const alive = (m: Mote) => m.age < m.life;

// Brightness over a mote's life: a quick flare, then a long glow that dies out.
export const glow = (m: Mote) => {
  if (!alive(m)) return 0;
  const t = m.age / m.life;
  return Math.min(1, t * 9) * (1 - t) ** 1.6;
};

export function stepMote(m: Mote, dt: number) {
  if (!alive(m)) return;
  const drag = Math.exp(-DRAG * dt);
  m.vx *= drag;
  m.vz *= drag;
  m.vy = m.vy * drag + LIFT * dt;
  m.x += m.vx * dt;
  m.y += m.vy * dt;
  m.z += m.vz * dt;
  m.age += dt;
}

// Seeds `count` motes in a ring around `origin`, swirling outward and up. Reuses the oldest motes first.
export function seedBurst(
  pool: Mote[],
  origin: { x: number; y: number; z: number },
  count: number,
  random = Math.random,
) {
  const order = pool
    .map((m, i) => [alive(m) ? m.age / m.life : 2, i] as const)
    .sort((a, b) => b[0] - a[0]);
  for (let k = 0; k < Math.min(count, pool.length); k++) {
    const m = pool[order[k][1]];
    const angle = random() * Math.PI * 2,
      speed = 0.9 + random() * 1.5,
      reach = 0.12 + random() * 0.22;
    Object.assign(m, {
      x: origin.x + Math.cos(angle) * reach,
      y: origin.y + random() * 0.5,
      z: origin.z + Math.sin(angle) * reach,
      vx: Math.cos(angle) * speed - Math.sin(angle) * 0.6,
      vy: 0.5 + random() * 1.2,
      vz: Math.sin(angle) * speed + Math.cos(angle) * 0.6,
      age: 0,
      life: 1.1 + random() * 0.9,
      tint: random(),
    });
  }
}

function sprite() {
  const size = 64,
    canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  const fill = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  fill.addColorStop(0, 'rgba(255,255,255,1)');
  fill.addColorStop(0.22, 'rgba(255,255,255,0.75)');
  fill.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = fill;
  g.fillRect(0, 0, size, size);
  return new T.CanvasTexture(canvas);
}

export function createMotes(parent: T.Object3D) {
  const pool = Array.from({ length: POOL }, newMote);
  const position = new Float32Array(POOL * 3),
    color = new Float32Array(POOL * 3);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(position, 3).setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('color', new T.BufferAttribute(color, 3).setUsage(T.DynamicDrawUsage));
  const points = new T.Points(
    geometry,
    new T.PointsMaterial({
      size: 0.1,
      map: sprite(),
      vertexColors: true,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  points.frustumCulled = false;
  points.renderOrder = 19;
  parent.add(points);
  // Warm brass to pale pollen, matching --brass and --brass-top.
  const low = new T.Color(0xd99a4e),
    high = new T.Color(0xfff2d6),
    mixed = new T.Color();
  return {
    // Moves the pool into the scene on screen; motes already in flight carry on there.
    attach(scene: T.Object3D) {
      if (points.parent !== scene) scene.add(points);
    },
    burst(origin: { x: number; y: number; z: number }, count = 36) {
      seedBurst(pool, origin, count);
    },
    update(dt: number) {
      pool.forEach((m, i) => {
        stepMote(m, dt);
        const light = glow(m) * 1.6;
        mixed.copy(low).lerp(high, m.tint);
        position.set([m.x, m.y, m.z], i * 3);
        color.set([mixed.r * light, mixed.g * light, mixed.b * light], i * 3);
      });
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.color.needsUpdate = true;
    },
  };
}
