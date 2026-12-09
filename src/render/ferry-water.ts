import * as T from 'three';
import type { Surfaces } from './surfaces.ts';

// The cistern reflects the same painted district that sits behind the quay.
export function ferryWater(root: T.Group, surfaces: Surfaces) {
  const uniforms = {
    sky: { value: surfaces.palmHouse },
    clock: { value: 0 },
    boat: { value: new T.Vector2() },
    running: { value: 0 },
    course: { value: 1 },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
    varying vec3 place;
    void main(){place=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(place,1.);}
  `,
    fragmentShader: `
    uniform sampler2D sky;uniform float clock,running,course;uniform vec2 boat;varying vec3 place;
    void main(){
      vec2 p=place.xz;float t=clock;
      float a=sin(p.y*6.8+p.x*1.7-t*2.2+sin(p.x*1.8));
      float b=sin(p.y*11.3-p.x*3.2+t*1.46);
      vec2 d=p-boat;float tail=d.y*course;
      float wake=exp(-abs(abs(d.x)-0.48-tail*0.35)*9.)*smoothstep(.25,1.,tail)*exp(-max(0.,tail)*.57)*running;
      vec3 normal=normalize(vec3(a*.039+b*.022,1.,a*.067-b*.027+wake*.18));
      vec3 eye=normalize(cameraPosition-place);vec3 reflected=reflect(-eye,normal);
      vec2 uv=vec2(.5+atan(reflected.x,-reflected.z)*.30,.46+reflected.y*.53);
      vec3 scenery=texture2D(sky,vec2(1.-abs(mod(uv.x+a*.008,2.)-1.),clamp(uv.y,0.02,.98))).rgb;
      float shelf=smoothstep(2.9,4.36,abs(p.x))+.23*smoothstep(3.8,6.6,abs(p.y));
      vec3 deep=mix(vec3(.028,.089,.093),vec3(.103,.181,.137),clamp(shelf,0.,1.));
      float fresnel=.23+.40*pow(1.-clamp(dot(eye,normal),0.,1.),2.);
      vec3 water=mix(deep,scenery,fresnel);
      float ripple=smoothstep(.83,1.,a*.63+b*.37);
      water+=vec3(.048,.060,.049)*ripple+vec3(.17,.23,.20)*wake;
      float shade=exp(-dot(d*vec2(1.29,.79),d*vec2(1.29,.79))*1.9);
      gl_FragColor=vec4(water*(1.-.36*shade),1.);
      #include <colorspace_fragment>
    }`,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(8.66, 18.75), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -0.12;
  root.add(mesh);
  return (t: number, x: number, z: number, speed: number, sign: number) => {
    uniforms.clock.value = t;
    uniforms.boat.value.set(x, z);
    uniforms.running.value = speed;
    uniforms.course.value = sign;
  };
}
