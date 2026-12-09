import * as T from 'three';
import { intakes, submerged, type Dive } from '../campaign/expeditions/diving-bell.ts';
import type { RoofKit } from './roof-kit.ts';

// The old cistern wall is visible through a moving band of reflected surface light.
export function cisternWall() {
  return new T.ShaderMaterial({
    uniforms: { clock: { value: 0 } },
    vertexShader: `varying vec2 location;
      void main(){
        vec4 place=modelMatrix*vec4(position,1.);
        location=place.xy;gl_Position=projectionMatrix*viewMatrix*place;
      }`,
    fragmentShader: `varying vec2 location;uniform float clock;
      float grain(vec2 p){return fract(sin(dot(p,vec2(41.53,73.19)))*43887.24);}
      void main(){
        vec2 p=location;float depth=clamp(-p.y/57.,0.,1.);
        vec2 courses=vec2(p.x*.36+mod(floor(p.y*.73),2.)*.5,p.y*.73);
        vec2 brick=fract(courses);
        float mortar=smoothstep(.011,.048,min(min(brick.x,1.-brick.x),min(brick.y,1.-brick.y)));
        vec3 stone=mix(vec3(.16,.31,.30),vec3(.041,.132,.17),depth);
        stone*=.79+.22*grain(floor(courses))+.04*grain(floor(p*13.));
        float shafts=pow(.5+.5*cos(p.x*.27+p.y*.18+sin(clock*.30+p.y*.11)),8.);
        float wave=sin(p.x*1.1+clock*.74+sin(p.y*.8))+cos(p.y*.94-clock*.6+sin(p.x*.79));
        float caustic=pow(clamp(1.-abs(wave)*1.7,0.,1.),4.);
        vec3 color=stone*(.71+.29*mortar)+vec3(.075,.115,.092)*shafts*(1.-depth*.8)
          +vec3(.045,.080,.075)*caustic*(1.-depth);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  });
}

export function intakeWorks(basin: T.Group, kit: RoofKit) {
  const { box, drum, group, oval, mats: m } = kit;
  const lit = new T.MeshStandardMaterial({
    color: 0xf6c68b,
    emissive: 0xcf8a3b,
    emissiveIntensity: 1.05,
    roughness: 0.58,
  });
  const clean = new T.MeshStandardMaterial({ color: 0x98c8b2, emissive: 0x528472, emissiveIntensity: 0.6 });
  const rootMat = new T.MeshStandardMaterial({ color: 0x556941, roughness: 0.91 });
  const circles = new T.TorusGeometry(0.87, 0.095, 8, 34);
  const sites = intakes.map((site, index) => {
    const frame = group(basin);
    frame.position.set(site.x, -site.y, -0.46);
    // Each intake drains a different column of the header. The gauge above it faces the bell.
    const bed = drum(frame, m.dark, 0, 0.02, 0, 0.93, 0.25);
    bed.rotation.x = Math.PI * 0.5;
    const rim = new T.Mesh(circles, m.copper);
    rim.position.z = 0.16;
    frame.add(rim);
    const shutters = Array.from({ length: 5 }, (_, j) =>
      box(frame, m.iron, 0, (j - 2) * 0.26, 0.2, 1.57 - Math.abs(j - 2) * 0.16, 0.22, 0.082),
    );
    const shaft = group(frame);
    shaft.position.z = 0.35;
    let slide = 1;
    if (site.kind === 'wheel') {
      const wheel = new T.Mesh(new T.TorusGeometry(0.66, 0.082, 10, 34), m.copper);
      shaft.add(wheel);
      for (let j = 0; j < 3; j++)
        box(shaft, m.copper, 0, 0, 0, 1.24, 0.074, 0.11).rotation.z = (j * Math.PI) / 3;
      oval(shaft, m.paper, 0.57, 0, 0.14, 0.082, 0.082, 0.15);
    } else if (site.kind === 'pin') {
      const pin = drum(shaft, m.copper, 0, 0, 0, 0.14, 1.52);
      pin.rotation.z = Math.PI / 2;
      box(frame, m.iron, 0.54, 0, 0.39, 0.26, 0.47, 0.42);
      box(frame, m.iron, -0.54, 0, 0.39, 0.26, 0.47, 0.42);
      const eye = new T.Mesh(new T.TorusGeometry(0.2, 0.049, 8, 22), m.paper);
      eye.position.set(-0.83, 0, 0.08);
      shaft.add(eye);
    } else {
      shaft.position.y = 0.72;
      for (let k = 0; k < 7; k++) {
        const x = (k - 3) * 0.19;
        const curve = new T.CatmullRomCurve3([
          new T.Vector3(x * 0.22, 0.45, 0),
          new T.Vector3(x + 0.17, -0.18, 0.17),
          new T.Vector3(-x * 0.77 + 0.08, -0.84, 0.21),
          new T.Vector3(x * 0.89, -1.59, 0.09),
        ]);
        shaft.add(new T.Mesh(new T.TubeGeometry(curve, 13, 0.045 + (k % 3) * 0.013, 5, false), rootMat));
      }
    }
    const lamp = oval(frame, lit, 1.08, 0.69, 0.28, 0.21, 0.2, 0.105);
    const ring = new T.Mesh(new T.TorusGeometry(0.24, 0.046, 7, 22), m.iron);
    ring.position.copy(lamp.position);
    frame.add(ring);
    box(frame, m.iron, 1.08, 0.29, 0.18, 0.12, 0.9, 0.14);
    const riser = drum(frame, m.copper, -1.48, 1.56, -0.62, 0.15, 4.8);
    for (const y of [-0.44, 1.23, 3.6]) {
      drum(frame, m.iron, riser.position.x, y, -0.62, 0.2, 0.11);
    }
    box(frame, m.iron, -0.77, -0.65, -0.58, 1.44, 0.25, 0.28);
    const spray = Array.from({ length: 7 }, (_, j) =>
      oval(frame, m.water, (j - 3) * 0.12, 0, 0.3, 0.05, 0.09, 0.05),
    );
    let opening = 0;
    return (s: Dive, dt: number) => {
      const cleared = !!(s.done & (1 << index)),
        holding = s.grip === index,
        available = submerged(s, index);
      lamp.material = cleared ? clean : available ? lit : m.dark;
      opening = T.MathUtils.damp(opening, cleared ? 1 : 0, 4.4, dt);
      shutters.forEach((slat, j) => (slat.rotation.x = -opening * (1 + 0.04 * j)));
      if (site.kind === 'wheel') {
        shaft.rotation.z = T.MathUtils.damp(
          shaft.rotation.z,
          (index % 2 ? -1 : 1) * (cleared ? 4.86 : holding ? s.turn * 4.86 : 0),
          11,
          dt,
        );
      } else if (site.kind === 'pin') {
        if (holding) slide = s.bell > site.x ? 1 : -1;
        shaft.position.x = T.MathUtils.damp(
          shaft.position.x,
          slide * (cleared ? 1.12 : holding ? Math.min(0.52, Math.abs(s.bell - site.x) * 0.083) : 0),
          9,
          dt,
        );
      } else {
        shaft.rotation.z = T.MathUtils.damp(
          shaft.rotation.z,
          cleared ? -1.35 : holding ? -0.1 * Math.max(0, site.y - s.depth) : 0,
          6,
          dt,
        );
        shaft.position.y = 0.72 + 0.36 * opening;
      }
      spray.forEach((bubble, j) => {
        const t = (s.current * (0.54 + j * 0.032) + j * 0.171) % 1;
        bubble.visible = opening > 0.03;
        bubble.position.set((j - 3) * 0.11 + Math.sin(t * 6 + j) * 0.13, t * 2.8 + 0.2, 0.37 + t * 0.18);
        bubble.scale.setScalar((0.045 + 0.047 * Math.sin(t * Math.PI)) * opening);
      });
    };
  });
  return (s: Dive, dt: number) => sites.forEach((update) => update(s, dt));
}
