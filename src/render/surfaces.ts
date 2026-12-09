import * as T from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { withAssetUrl } from '../assets/game-assets.ts';

// Both split-screen views share a drawing buffer. Match the display up to a 4K pixel budget.
export function renderPixelRatio(width: number, height: number, displayRatio: number) {
  return Math.min(displayRatio, Math.sqrt((3840 * 2160) / (width * height)));
}

type Surface = 'wood' | 'brick' | 'iron' | 'soil' | 'roof-slate' | 'landing-slate' | 'worn-steel' | 'rail-ballast' | 'nursery-loam';
export async function loadSurfaces() {
  const loader = new T.TextureLoader();
  const image = (id: string, type: string) => withAssetUrl('surface-' + id, type, (url) => loader.loadAsync(url));
  async function surface(id: Surface) {
    const [map, normalMap, roughnessMap] = await Promise.all(
      ['color', 'normal', 'rough'].map((key) =>
        image(id + '-' + key, 'image/jpeg'),
      ),
    );
    for (const tex of [map, normalMap, roughnessMap]) {
      tex.wrapS = tex.wrapT = T.RepeatWrapping;
      tex.anisotropy = 8;
    }
    map.colorSpace = T.SRGBColorSpace;
    return { map, normalMap, roughnessMap };
  }
  const [wood, brick, iron, soil, roofSlate, landingSlate, wornSteel, railBallast, nurseryLoam, sky, distance, midground, palmHouse, silk, setts] = await Promise.all([
    surface('wood'),
    surface('brick'),
    surface('iron'),
    surface('soil'),
    surface('roof-slate'),
    surface('landing-slate'),
    surface('worn-steel'),
    surface('rail-ballast'),
    surface('nursery-loam'),
    withAssetUrl('surface-sky-sky', 'application/octet-stream', (url) => new HDRLoader().loadAsync(url)),
    image('conservatory-distance', 'image/jpeg'),
    image('conservatory-midground', 'image/png'),
    image('palm-house-skyline', 'image/jpeg'),
    image('silk-moth', 'image/webp'),
    image('yard-setts', 'image/jpeg'),
  ]);
  setts.wrapS = setts.wrapT = T.MirroredRepeatWrapping;
  setts.anisotropy = 8;
  setts.colorSpace =
    silk.colorSpace =
    palmHouse.colorSpace =
    distance.colorSpace =
    midground.colorSpace =
      T.SRGBColorSpace;
  sky.mapping = T.EquirectangularReflectionMapping;
  return { wood, brick, iron, soil, roofSlate, landingSlate, wornSteel, railBallast, nurseryLoam, sky, distance, midground, palmHouse, silk, setts };
}
export type Surfaces = Awaited<ReturnType<typeof loadSurfaces>>;
