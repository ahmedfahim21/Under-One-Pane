import * as T from 'three';

// Camera layers that carry each gardener's marker. A split view enables only its own,
// so each player sees a chevron over their own gardener and nothing over their partner.
export const markerLayer = (seat: number) => 5 + seat;

// The accents match --ivo and --nell in src/ui/style.css.
const accents = ['#dcaa79', '#9fc5c5'];

function chevron(color: string) {
  const size = 128,
    canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  g.lineJoin = g.lineCap = 'round';
  const path = () => {
    g.beginPath();
    g.moveTo(30, 44);
    g.lineTo(64, 84);
    g.lineTo(98, 44);
  };
  g.shadowColor = color;
  g.shadowBlur = 18;
  path();
  g.strokeStyle = '#0a1218';
  g.lineWidth = 30;
  g.stroke();
  g.shadowBlur = 0;
  path();
  g.strokeStyle = color;
  g.lineWidth = 16;
  g.stroke();
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

// Where each seat's gardener was last drawn. Every copy of a gardener shares its marker's material,
// so this follows the player into whichever scene is on screen: rooftop, roofs, rooms or landing.
const sightings: { scene: T.Object3D; marker: T.Object3D; at: number }[] = [];
export function sighting(seat: number, now: number, gardenerAt: T.Vector3) {
  const seen = sightings[seat];
  if (!seen || now - seen.at > 250 || !seen.marker.parent) return null;
  seen.marker.parent.getWorldPosition(gardenerAt);
  return seen.scene;
}

// Hangs above the rig, so every copy of the gardener (rooms, tram, moth, bell) carries it too.
export function seatMarker(seat: 0 | 1, rig: T.Object3D) {
  const top = new T.Box3().setFromObject(rig).max.y - rig.position.y;
  const marker = new T.Sprite(
    new T.SpriteMaterial({
      map: chevron(accents[seat]),
      sizeAttenuation: false,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      opacity: 0.92,
      toneMapped: false,
    }),
  );
  marker.scale.setScalar(0.055);
  marker.position.y = (Number.isFinite(top) ? top : 1.1) + 0.3;
  marker.renderOrder = 20;
  marker.layers.set(markerLayer(seat));
  marker.name = 'seat-marker';
  marker.material.onBeforeRender = (_renderer, scene, _camera, _geometry, object) => {
    const seen = (sightings[seat] ??= { scene, marker: object, at: 0 });
    Object.assign(seen, { scene, marker: object, at: performance.now() });
  };
  rig.add(marker);
  return marker;
}
