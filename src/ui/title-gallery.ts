import type { Chapter } from '../campaign/types.ts';
import { get } from './elements.ts';

const scenes = [
  { id: 'palm-house', name: 'The palm house' },
  { id: 'seed-archive', name: 'The seed archive', chapter: 'bridge' },
  { id: 'freight-at-dusk', name: 'The freight cutting', chapter: 'cart' },
  { id: 'last-shutter', name: 'The last shutter', chapter: 'shutter' },
];

export function titleGallery() {
  const plate = get('title-plate');
  const name = get('scenery-name');
  let index = 0;
  let visible = false;
  let checkpoint: Chapter | undefined;

  function select(next: number) {
    index = (next + scenes.length) % scenes.length;
    plate.dataset.scene = scenes[index].id;
    name.textContent = scenes[index].name;
  }

  get('scenery-previous').addEventListener('click', () => select(index - 1));
  get('scenery-next').addEventListener('click', () => select(index + 1));

  return (onTitle: boolean, chapter?: Chapter) => {
    if (onTitle && (!visible || checkpoint !== chapter)) {
      select(scenes.findIndex((scene) => scene.chapter === chapter));
    }
    visible = onTitle;
    checkpoint = chapter;
  };
}
