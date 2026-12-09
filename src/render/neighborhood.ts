import * as T from 'three';
import type { Chapter } from '../campaign/types.ts';
import type { Surfaces } from './surfaces.ts';

const skyVertex = `
  varying vec3 direction;
  void main(){
    direction=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;
const skyFragment = `
  varying vec3 direction;
  uniform sampler2D painting;
  uniform float time,turn,shelter;
  float hash(vec2 p){return fract(sin(dot(p,vec2(39.13,71.81)))*43758.5453);}
  float cloud(vec2 p){
    vec2 id=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(id),hash(id+vec2(1.,0.)),f.x),mix(hash(id+vec2(0.,1.)),hash(id+1.),f.x),f.y);
  }
  void main(){
    vec3 d=normalize(direction);
    float yaw=atan(d.x,-d.z);
    float u=.53+yaw*0.46+turn;
    // Reversing alternate repetitions joins the first and last edge without a visible cut.
    u=1.-abs(mod(u,2.)-1.);
    float v=clamp(.54+asin(d.y)*.90,.01,.995);
    float high=smoothstep(.62,.91,v);
    vec2 uv=vec2(clamp(u+high*.0035*sin(time*.075+v*9.),.001,.999),v);
    vec3 c=texture2D(painting,uv).rgb;
    float shadow=cloud(vec2(yaw*4.+time*.045,v*6.));
    c*=.90+.12*shadow;
    float drift=cloud(vec2(yaw*9.+time*.045,v*11.))*.7+cloud(vec2(yaw*19.-time*.035,v*19.))*.3;
    float mist=(1.-smoothstep(.08,.34,abs(v-.53)))*smoothstep(.32,.76,drift);
    c=mix(c,vec3(.23,.31,.34),mist*.16*(1.-shelter*.65));
    c=mix(c,c*vec3(1.19,1.07,.94)+vec3(.052,.028,.009),shelter*.8);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`;

export function neighborhood(scene: T.Scene, surfaces: Surfaces, travelling: boolean) {
  const group = new T.Group();
  scene.add(group);
  const uniforms = {
    painting: { value: travelling ? surfaces.palmHouse : surfaces.distance },
    time: { value: 0 },
    turn: { value: 0 },
    shelter: { value: 0 },
  };
  const far = new T.Mesh(
    new T.SphereGeometry(56, 64, 32),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      side: T.BackSide,
      depthWrite: false,
    }),
  );
  far.renderOrder = -10;
  group.add(far);
  const nearTexture = surfaces.midground.clone();
  nearTexture.wrapS = T.MirroredRepeatWrapping;
  nearTexture.repeat.x = 4;
  nearTexture.needsUpdate = true;
  const lampTime = { value: 0 };
  const frontMat = new T.MeshBasicMaterial({
    map: nearTexture,
    color: 0xb9c7ce,
    transparent: true,
    alphaTest: 0.1,
    depthWrite: false,
    side: T.BackSide,
    fog: false,
  });
  frontMat.onBeforeCompile = (shader) => {
    // Preserve parallax, but depth-test the painted silhouette behind every playable deck.
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\ngl_Position.z = gl_Position.w;',
    );
    shader.uniforms.lampTime = lampTime;
    shader.fragmentShader = 'uniform float lampTime;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      float warm=smoothstep(.09,.42,diffuseColor.r-diffuseColor.b)*smoothstep(.16,.45,diffuseColor.r);
      float roomPhase=floor(vMapUv.x*77.)*.86+floor(vMapUv.y*4.)*2.;
      diffuseColor.rgb*=1.+warm*(.07*sin(lampTime*1.8+roomPhase)+.16*sin(lampTime*.47+roomPhase));`,
    );
  };
  const near = new T.Mesh(new T.CylinderGeometry(24, 24, 18, 96, 1, true), frontMat);
  near.position.y = -3.15;
  near.rotation.y = 1.24;
  near.renderOrder = -6;
  group.add(near);

  // Short curls of vapor rise in the middle distance. Their world positions give
  // each gardener a different sightline while their motion follows the same wind.
  const vaporCount = 92,
    vaporPos = new Float32Array(vaporCount * 3);
  const vaporGeo = new T.BufferGeometry();
  vaporGeo.setAttribute('position', new T.BufferAttribute(vaporPos, 3).setUsage(T.DynamicDrawUsage));
  const puffs = new T.Points(
    vaporGeo,
    new T.ShaderMaterial({
      uniforms: { haze: { value: 0.15 } },
      vertexShader: `void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(245./max(1.,-p.z),2.,32.);}`,
      fragmentShader: `uniform float haze;void main(){vec2 q=gl_PointCoord-.5;float a=max(0.,1.-dot(q,q)*4.);gl_FragColor=vec4(.52,.64,.69,a*a*haze);}
    `,
      transparent: true,
      depthWrite: false,
    }),
  );
  puffs.frustumCulled = false;
  puffs.renderOrder = 1;
  group.add(puffs);
  const spray = new Float32Array(210 * 6);
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(spray, 3).setUsage(T.DynamicDrawUsage));
  const streaks = new T.LineSegments(
    geo,
    new T.LineBasicMaterial({ color: 0x9cbbca, transparent: true, opacity: 0.31, depthWrite: false }),
  );
  streaks.frustumCulled = false;
  group.add(streaks);
  streaks.visible = travelling;
  const fract = (n: number) => n - Math.floor(n);
  const noise = (i: number) => fract(Math.sin(i * 61.7 + 16.2) * 7852.7);
  const drops = Array.from({ length: spray.length / 6 }, (_, i) => ({
    x: noise(i) * 19 - 9.5,
    z: -noise(i + 381) * 24 + 5,
    v: 1 + noise(i + 18),
    phase: noise(i + 75),
  }));
  let warmth = 0;
  return function weather(
    time: number,
    origin: T.Vector3,
    distance: number,
    sheltered: boolean,
    dt: number,
    field?: Chapter,
  ) {
    warmth = T.MathUtils.damp(warmth, sheltered ? 1 : 0, 0.65, dt);
    lampTime.value = time;
    uniforms.time.value = time;
    uniforms.shelter.value = warmth;
    uniforms.turn.value = travelling ? Math.sin(distance * 0.006) * 0.065 : 0;
    group.position.copy(origin);
    // The camera-relative rooftop ring fits small workrooms. Both outdoor arenas
    // extend past its 24 m radius, so use the distant panorama throughout the field.
    const distantOnly = field === 'bridge' || field === 'cart';
    near.visible = !distantOnly;
    far.scale.setScalar(distantOnly ? 2.8 : 1);
    near.rotation.y = 1.24 + (travelling ? distance * 0.0035 : 0);
    near.position.y = travelling ? -10.5 + Math.sin(distance * 0.021) * 0.55 : -3.15;
    const wind = 0.65 + 0.45 * Math.sin(time * 0.51);
    for (let i = 0; i < vaporCount; i++) {
      const lane = i % 4,
        a = fract(time * (0.09 + 0.008 * lane) + Math.floor(i / 4) / 23);
      const j = i * 3;
      vaporPos[j] = [-14, -8, 7, 13][lane] + wind * a * 2.1 + 0.3 * Math.sin(i * 0.62 + a * 6);
      vaporPos[j + 1] = -0.85 + lane * 0.33 + a * 3.8;
      vaporPos[j + 2] = -13 - lane * 0.9 + Math.sin(a * 3 + i) * 0.27;
    }
    vaporGeo.attributes.position.needsUpdate = true;
    puffs.material.uniforms.haze.value = 0.09 + wind * 0.035;
    if (travelling) {
      drops.forEach((d, i) => {
        const a = fract(d.phase - time * 0.68 * d.v),
          j = i * 6;
        spray[j] = d.x + wind * a;
        spray[j + 1] = a * 11 - 1;
        spray[j + 2] = d.z;
        spray[j + 3] = spray[j] - 0.045 * wind;
        spray[j + 4] = spray[j + 1] + 0.23;
        spray[j + 5] = d.z + 0.042;
      });
      geo.attributes.position.needsUpdate = true;
      streaks.material.opacity = 0.29 - warmth * 0.2;
    }
  };
}
