import type { Chapter } from '../campaign/types.ts';
import { get } from './elements.ts';

const scenes: { id: string; chapter?: Chapter }[] = [
  { id: 'palm-house' },
  { id: 'seed-archive', chapter: 'bridge' },
  { id: 'freight-at-dusk', chapter: 'cart' },
  { id: 'last-shutter', chapter: 'shutter' },
];

// The title artwork shows the chapter of the saved checkpoint, or the palm house without one.
export function titleGallery() {
  const plate = get('title-plate');
  return (onTitle: boolean, chapter?: Chapter) => {
    if (!onTitle) return;
    plate.dataset.scene = (scenes.find((scene) => scene.chapter === chapter) ?? scenes[0]).id;
  };
}
