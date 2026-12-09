import { get } from './elements.ts';
import { letter } from './lettering.ts';

// The roll starts rising a little into the closing film and comes to rest before it ends,
// so the last block holds on screen for the film's final seconds.
export const ROLL_START = 0.1;
export const ROLL_STOP = 0.84;

// Vertical offset of the roll at `progress` (0..1 through the closing film): it enters from the
// bottom of a `frame`-tall window and stops with its `last` block centred in the window.
export function rollOffset(progress: number, frame: number, roll: number, last: number) {
  const t = Math.min(1, Math.max(0, (progress - ROLL_START) / (ROLL_STOP - ROLL_START)));
  const rest = frame / 2 - (roll - last / 2);
  return frame + (rest - frame) * t;
}

// The veil that keeps the credits legible darkens in just before the roll arrives.
export const veil = (progress: number) => Math.min(1, Math.max(0, (progress - 0.03) / (ROLL_START - 0.03)));

// Credits over the closing film. The names come from the menu's Credits page, so there is one list.
export function creditRoll() {
  let built = false;
  return {
    update(progress: number | null) {
      const window = get('closing');
      if (progress === null) {
        window.hidden = true;
        return;
      }
      const roll = window.querySelector<HTMLElement>('.roll')!;
      if (!built) {
        built = true;
        const names = get('page-credits').querySelector('dl')!.cloneNode(true) as HTMLElement;
        roll.querySelector('.roll-names')!.replaceChildren(names);
        letter(get('closing-title'), 'Under One Pane');
      }
      window.hidden = false;
      window.style.setProperty('--veil', veil(progress).toFixed(3));
      const last = roll.lastElementChild as HTMLElement;
      const y = rollOffset(progress, window.clientHeight, roll.offsetHeight, last.offsetHeight);
      roll.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
    },
  };
}
