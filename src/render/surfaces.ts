import * as T from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

// Both split-screen views share a drawing buffer. Match the display up to a 4K pixel budget.
export function renderPixelRatio(width: number, height: number, displayRatio: number) {
  return Math.min(displayRatio, Math.sqrt((3840 * 2160) / (width * height)));
}

type Surface = 'wood' | 'brick' | 'iron' | 'soil' | 'roof-slate' | 'landing-slate' | 'worn-steel' | 'rail-ballast' | 'nursery-loam';
export async function loadSurfaces() {
  const get = (id: string) => {
    const el = document.getElementById('surface-' + id);
    if (!el?.textContent) throw new Error('Missing surface ' + id);
    return el.textContent;
  };
  const loader = new T.TextureLoader();
  async function surface(id: Surface) {
    const [map, normalMap, roughnessMap] = await Promise.all(
      ['color', 'normal', 'rough'].map((key) =>
        loader.loadAsync('data:image/jpeg;base64,' + get(id + '-' + key)),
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
    new HDRLoader().loadAsync('data:application/octet-stream;base64,' + get('sky-sky')),
    loader.loadAsync('data:image/jpeg;base64,' + get('conservatory-distance')),
    loader.loadAsync('data:image/png;base64,' + get('conservatory-midground')),
    loader.loadAsync('data:image/jpeg;base64,' + get('palm-house-skyline')),
    loader.loadAsync('data:image/webp;base64,' + get('silk-moth')),
    loader.loadAsync('data:image/jpeg;base64,' + get('yard-setts')),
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
