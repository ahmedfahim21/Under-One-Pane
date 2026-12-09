import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { finishAsset } from './materials.ts';
export async function loadProp(
  id: string,
  footprint: number,
  anchor: 'center' | 'ground' | 'hand' | 'person',
) {
  const source = document.getElementById('model-' + id)?.textContent?.trim();
  if (!source) throw new Error(`Embedded model ${id} is missing`);
  const bin = Uint8Array.from(atob(source), (letter) => letter.charCodeAt(0));
  const { scene: asset } = await new GLTFLoader().parseAsync(bin.buffer, '');
  if (!['palm-fernery', 'freight-derrick', 'tidal-regulator'].includes(id)) finishAsset(asset, id);
  const bounds = new T.Box3().setFromObject(asset);
  if (bounds.isEmpty()) throw new Error(`Model ${id} has no visible geometry`);
  const center = bounds.getCenter(new T.Vector3());
  const size = bounds.getSize(new T.Vector3());
  asset.position.sub(center);
  if (anchor === 'ground' || anchor === 'person') asset.position.y += size.y / 2;
  const mount = new T.Group();
  mount.add(asset);
  const sourceSpan =
    anchor === 'person'
      ? size.y
      : anchor === 'ground'
        ? Math.max(size.x, size.z)
        : Math.max(size.x, size.y, size.z);
  if (sourceSpan <= 0) throw new Error(`Model ${id} has no usable dimensions`);
  mount.scale.setScalar(footprint / sourceSpan);
  if (anchor === 'hand') mount.position.set(0.275, 0.57, 0.23);
  return mount;
}
