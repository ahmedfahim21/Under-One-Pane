import * as T from 'three';

// Hue substitutions apply to albedo before lighting. The scan's printed lines,
// folds and worn highlights therefore survive repainting the enamel.
const castMetal: Record<string, [number, number]> = {
  'braced-square-frame': [0x405b59, 0x9a7450],
  'crank-reel': [0x42636d, 0xb48859],
  'drum-housing': [0x41555d, 0x9e7457],
  'potted-flower-cluster': [0xa7684e, 0x86965f],
};
function paintCasting(mesh: T.Mesh, material: T.MeshStandardMaterial, id: string) {
  const finish = castMetal[id];
  if (!finish || material.map) return;
  const geometry = mesh.geometry;
  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox!;
  const points = geometry.getAttribute('position'),
    normals = geometry.getAttribute('normal');
  const colors = new Float32Array(points.count * 3),
    base = new T.Color(finish[0]),
    edge = new T.Color(finish[1]),
    paint = new T.Color();
  for (let i = 0; i < points.count; i++) {
    const y = (points.getY(i) - bounds.min.y) / Math.max(0.001, bounds.max.y - bounds.min.y);
    const fleck = 0.5 + 0.5 * Math.sin(points.getX(i) * 47 + points.getZ(i) * 61);
    const wear =
      id === 'potted-flower-cluster'
        ? T.MathUtils.smoothstep(y, 0.28, 0.62)
        : T.MathUtils.clamp((normals.getY(i) * 0.42 + 0.2) * (0.55 + 0.45 * fleck), 0, 0.73);
    paint.copy(base).lerp(edge, wear);
    paint.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
  material.vertexColors = true;
  material.color.setHex(0xffffff);
  material.metalness = id === 'potted-flower-cluster' ? 0.04 : 0.46;
  material.roughness = 0.69;
}
export function finishAsset(asset: T.Object3D, id: string) {
  const vehicle = ['cart', 'maintenance-cart'].includes(id);
  const person = id.endsWith('gardener');
  asset.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const materials: T.Material[] = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of materials) {
      if (!(m instanceof T.MeshStandardMaterial)) continue;
      paintCasting(o, m, id);
      m.onBeforeCompile = (shader) => {
        shader.uniforms.vehicleEnamel = { value: vehicle ? 1 : 0 };
        shader.uniforms.clothing = { value: person ? 1 : 0 };
        shader.fragmentShader = 'uniform float vehicleEnamel, clothing;\n' + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          vec3 pigment=pow(max(vec3(0.),diffuseColor.rgb),vec3(1./2.2));
          float value=dot(pigment,vec3(.24,.65,.11));
          float yellow=smoothstep(.065,.29,min(pigment.r,pigment.g)-pigment.b)*
            smoothstep(.48,.79,pigment.g/max(.01,pigment.r));
          float teal=smoothstep(.025,.18,min(pigment.g,pigment.b)-pigment.r);
          float cloth=smoothstep(.11,.31,pigment.r-max(pigment.g,pigment.b));
          vec3 enamel=mix(vec3(.78,.64,.43),vec3(.33,.48,.57),vehicleEnamel);
          vec3 base=mix(vec3(value*.94,value*.97,value),pigment,mix(.61,.85,clothing));
          base=mix(base,enamel*(.30+.83*value),yellow*mix(.92,.24,clothing));
          base=mix(base,vec3(.34,.53,.55)*(.38+1.04*value),teal*.72);
          base=mix(base,vec3(.72,.42,.275)*(.39+1.04*value),cloth*mix(.58,.47,clothing));
          diffuseColor.rgb=pow(max(base,vec3(0.)),vec3(2.2));`,
        );
      };
      m.customProgramCacheKey = () => 'stormglass-enamel';
    }
  });
}
