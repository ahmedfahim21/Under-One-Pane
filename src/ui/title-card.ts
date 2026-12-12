import { get } from './elements.ts';
import { letter } from './lettering.ts';

export type ChapterId = 'bridge' | 'cart' | 'shutter';

// One source for chapter names: the HUD folio, the pause menu and the title card all read it.
export const chapters: Record<ChapterId, { title: string; folio: string; line: string }> = {
  bridge: {
    title: 'The Vine Bridge',
    folio: 'Chapter one',
    line: 'Two roofs and a broken footbridge',
  },
  cart: {
    title: 'Runaway Cart',
    folio: 'Chapter two',
    line: 'The old freight line, running downhill',
  },
  shutter: {
    title: 'The Last Shutter',
    folio: 'Chapter three',
    line: 'The shelter, and the one shutter left open',
  },
};

let wired = false;

// The card plays once over the opening of each chapter, after its film, and then removes itself.
export function titleCard(chapter: ChapterId) {
  const card = get('title-card');
  if (!wired) {
    wired = true;
    card.addEventListener('animationend', (e) => {
      if (e.target === card) card.hidden = true;
    });
  }
  const { title, folio, line } = chapters[chapter];
  card.querySelector('.folio')!.textContent = folio;
  letter(card.querySelector('h2')!, title);
  card.querySelector('.card-line')!.textContent = line;
  card.hidden = true;
  card.classList.remove('dismissed');
  void card.offsetWidth;
  card.hidden = false;
}
