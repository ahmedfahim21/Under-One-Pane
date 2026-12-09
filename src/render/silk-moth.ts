import * as T from 'three';
import type { RoofKit } from './roof-kit.ts';

// The painted upper surface cups along the span. Keeping the wing roots on the body
// lets each half fold against the saddle when the two gardeners land.
export function silkWings(moth: T.Group, kit: RoofKit) {
  const wings = [-1, 1].map((side) => {
    const pivot = kit.group(moth);
    const geometry = new T.PlaneGeometry(1, 1, 14, 10);
    const points = geometry.attributes.position,
      uv = geometry.attributes.uv;
    const flex = new Float32Array(points.count * 3);
    for (let i = 0; i < points.count; i++) {
      const along = uv.getX(i),
        chord = uv.getY(i);
      points.setXYZ(
        i,
        side * (0.035 + 1.64 * along),
        0.047 + 0.103 * Math.sin(along * Math.PI) - 0.061 * along + 0.032 * Math.sin(chord * Math.PI),
        (chord - 0.49) * 1.72,
      );
      // The trailing edge lags the stroke. The root by the saddle has zero displacement.
      flex[i * 3 + 1] = along * along * (.085 + .22 * (1 - chord));
      uv.setXY(i, 0.5 + side * (0.035 + 0.465 * along), chord);
    }
    geometry.computeVertexNormals();
    geometry.morphTargetsRelative = true;
    geometry.morphAttributes.position = [new T.Float32BufferAttribute(flex, 3)];
    const surface = new T.Mesh(geometry, kit.mats.silk);
    pivot.add(surface);
    return { pivot, surface, side };
  });
  return (angle: number, flex: number) => {
    for (const wing of wings) {
      wing.pivot.rotation.z = wing.side * angle;
      wing.surface.morphTargetInfluences![0] = flex;
    }
  };
}

// Integrating the stroke keeps it continuous when Nell changes speed, including late in a long flight.
export function mothWingbeat() {
  let phase = 0, fold = 0;
  return (dt: number, speed: number, folding: boolean, landed: boolean) => {
    const target = landed ? 1 : folding ? .64 : 0;
    fold = T.MathUtils.damp(fold, target, landed ? 8 : 6, dt);
    phase = (phase + dt * (5 + speed) * (1 - .65 * fold)) % (Math.PI * 2);
    const angle = T.MathUtils.lerp(.26 + .58 * Math.sin(phase), 1.07 + .035 * Math.sin(phase), fold);
    return { angle, flex: -.88 * Math.cos(phase) * (1 - fold) };
  };
}
