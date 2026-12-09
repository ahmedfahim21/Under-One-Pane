import { deliveryHints } from '../campaign/shutter/delivery.ts';
import { landmarks, near } from '../campaign/bridge/crossing.ts';
import { laneInstruction, switches } from '../campaign/freight/railway.ts';
import type { CampaignSession } from '../campaign/session.ts';
import { footholds, openingBand } from '../campaign/shutter/footholds.ts';
import { get } from './elements.ts';
import { chapters } from './title-card.ts';
import { letter } from './lettering.ts';
// True when the objective names a different task, not just a counter moving within the same one.
export const newTask = (previous: string, next: string) =>
  previous.replace(/\d+/g, '#') !== next.replace(/\d+/g, '#');

export function campaignHud(
  run: () => CampaignSession,
  inFilm: () => boolean,
  inputDisplay: readonly string[],
  onlineSeat: () => number | undefined,
  binding: (seat: number, word: string, pad: boolean) => string,
) {
  const text = (el: HTMLElement, value: string) => {
    if (el.id === 'caption') {
      if (el.dataset.line === value) return;
      el.dataset.line = value;
      const [speaker, ...words] = value.split('·');
      el.dataset.voice = words.length ? speaker.trim() : '';
      el.textContent = words.length ? words.join('·').trim() : value;
      return;
    }
    if (el.id === 'seed-hint' || el.id === 'fan-hint') {
      const seat = el.id === 'seed-hint' ? 0 : 1;
      const pad = inputDisplay[el.id === 'seed-hint' ? 0 : 1] === 'pad';
      value = value
        .replace(/^(Ivo|Nell) · /, '')
        .replace(/([FKGL]) \/ ([XA])/g, (_, key, button) =>
          pad ? binding(seat, button === 'X' ? 'RT' : button, true) : key,
        )
        .replace(/WASD \/ stick/g, pad ? 'left stick' : 'WASD')
        .replace(/A \/ D(?: or stick)?/g, pad ? 'left stick' : 'A / D')
        .replace('← → steer', pad ? 'left stick to steer' : '← → steer')
        .replace(/(Up|Down) \/ stick/g, (_, direction) =>
          pad ? 'stick ' + direction.toLowerCase() : direction,
        )
        .replace(/\((A|D)\) \/ stick/g, (_, key) => (pad ? 'with the stick' : '(' + key + ')'));
      if (!pad)
        value = value.replace(
          /[Uu]p \/ down|WASD|A \/ D|← →|\b(F|G|K|L|Up|Down)\b/g,
          (word) => word.endsWith('/ down')
            ? binding(seat, 'Up', false) + ' / ' + binding(seat, 'Down', false)
            : binding(seat, word, false),
        );
      if (el.dataset.hint === value) return;
      el.dataset.hint = value;
      const fragment = document.createDocumentFragment();
      const parts = value.split(/(\b(?:RT|WASD|[AFDGKLX])\b|← →)/g);
      for (const [i, part] of parts.entries()) {
        // "A missed note" starts a sentence. Only label A where it denotes an actual input.
        if (
          part === 'A' &&
          !/\b(?:hold|press|tap|use|with)\s+$|[(]$/i.test(parts[i - 1] || '') &&
          !/^\s*\//.test(parts[i + 1] || '')
        ) {
          fragment.append(part);
          continue;
        }
        if (/^(?:RT|WASD|[AFDGKLX]|← →)$/.test(part)) {
          const key = document.createElement('kbd');
          key.textContent = part;
          fragment.append(key);
        } else fragment.append(part);
      }
      el.replaceChildren(fragment);
      return;
    }
    if (el.textContent === value) return;
    const previous = el.textContent ?? '';
    el.textContent = value;
    // A new task gets a short entrance. Counters ticking inside the same task (bar 3 / 24) do not.
    if (el.id === 'objective' && newTask(previous, value)) {
      el.classList.remove('fresh');
      void el.offsetWidth;
      el.classList.add('fresh');
    }
    if (el.id === 'story') {
      el.classList.remove('spoken');
      if (run().travelling) {
        void el.offsetWidth;
        el.classList.add('spoken');
      }
    }
  };
  function updateHud(number: number, message: string) {
    const { chapter, cart, shutter, state } = run();
    text(get('objective'), message);
    document.querySelectorAll('.steps i').forEach((dot, i) => {
      dot.classList.toggle('done', i + 1 < number);
      dot.classList.toggle('current', i + 1 === number);
    });
    text(get('chapter'), chapters[chapter].title);
    text(
      get('story'),
      {
        bridge: 'The storm has cut the roof in two. The last seed tray is on the far side.',
        cart: 'Runoff is reaching the track. Get the tray under cover.',
        shutter: 'The shelter is flooding through one open shutter.',
      }[chapter],
    );
    const meter = get('opening-meter');
    meter.hidden = chapter !== 'shutter' || shutter.secured;
    if (chapter === 'shutter') {
      const needle = get('opening-needle');
      needle.style.left = `${100 * shutter.opening}%`;
      const band = meter.querySelector('span')!;
      band.style.left = '52%';
      band.style.width = '31%';
      meter.setAttribute('aria-label', 'Shutter alignment');
      const aligned = shutter.opening >= openingBand[0] && shutter.opening <= openingBand[1];
      meter.classList.toggle('aligned', aligned);
      const spot = footholds[shutter.grown];
      text(
        get('seed-hint'),
        shutter.secured
          ? 'Ivo · stand at the orange mark and hold F / X'
          : spot
            ? 'Ivo · use F / X at the next seed socket, then jump'
            : aligned
              ? 'Ivo · the latch is aligned. Press F / X'
              : 'Ivo · get to the latch and wait for the marked band',
      );
      text(
        get('fan-hint'),
        shutter.secured
          ? 'Nell · stand at the teal mark and hold K / X'
          : `Nell · ${aligned ? 'in the band · call for Ivo to latch' : 'hold K / X at the crank to raise the shutter'}`,
      );
      if (shutter.won && run().passage.won) {
        const [goal, seed, fan] = deliveryHints(run().delivery);
        text(get('chapter'), 'Mrs. Sen’s landing');
        text(get('objective'), goal);
        text(get('seed-hint'), seed);
        text(get('fan-hint'), fan);
        text(get('story'), 'Fourth floor · the window above the old freight line');
      }
      showWin(
        shutter.won && run().delivery.phase === 'received',
        'Epilogue',
        'First light',
        'Mrs. Sen has her runner beans. Tomorrow she can plant the next row.',
        'Play again from the bridge',
        true,
      );
      return;
    }
    if (chapter === 'cart') {
      const { next, fault, fanAboard, seedAboard, planted, won } = cart;
      const switchSpot = switches[next];
      const side = laneInstruction(next);
      const seedHint = seedAboard
        ? 'Hold on to the tray'
        : !switchSpot
          ? 'Approach the cart and press F / X to board'
          : planted[next]
            ? 'Bumper ready. Get ahead to the next switch'
            : 'Stand in the orange ring and use F / X to grow a bumper';
      const fanHint = !fanAboard
        ? 'Press K / X next to the cart to board'
        : seedAboard
          ? 'Hold K / X to reach the shelter'
          : switchSpot && fault === 'missing-vine' && !planted[next]
            ? 'Wait for Seed to grow the bumper, then try again'
            : switchSpot && fault === 'wrong-side'
              ? `Steer to the ${side} rail before trying again`
              : switchSpot
                ? `Hold K / X to push · ${side === 'back' ? 'Up' : 'Down'} / stick to the ${side} rail`
                : 'Wait for Seed to board';
      text(get('seed-hint'), seedHint);
      text(get('fan-hint'), fanHint);
      showWin(
        won,
        'Runaway Cart · complete',
        'Under cover',
        'The tray made it. Rain is coming in through the last shutter.',
        'Continue to The Last Shutter',
      );
      return;
    }
    const { seed, fan, growth, bend, latched, blowing, won } = state;
    const seedHint = latched
      ? 'Head to the far door'
      : growth < 1
        ? near(seed, landmarks.seed, 0.93)
          ? `Hold F / X to grow · ${Math.round(growth * 100)}%`
          : 'Go to the planting bed beside the break'
        : near(seed, landmarks.latch, 0.72) && seed.x >= 2.58
          ? 'F / X to secure the vine'
          : bend >= 0.972
            ? 'Cross now · stay on the vine'
            : 'Wait for Fan to lower the vine';
    const fanHint = latched
      ? 'Cross the bridge and meet Seed'
      : growth < 1
        ? 'Take the wind station beside the roof vent'
        : blowing
          ? bend >= 0.972
            ? 'Keep holding until Seed secures it'
            : `Bending the vine · ${Math.round(bend * 100)}%`
          : near(fan, landmarks.fan, 0.95)
            ? 'Hold K / X to bend the vine'
            : 'Return to the wind station';
    text(get('seed-hint'), seedHint);
    text(get('fan-hint'), fanHint);
    showWin(
      won,
      'The Vine Bridge · complete',
      'The archive is packed',
      'The dry seed sieves are ready. The last freight wagon is still on the roof.',
      'Continue to Runaway Cart',
    );
  }

  // `ending` is the card after the closing film: it leads back to the title, with replay as the quieter choice.
  // Online, both players share one session, so only the shared replay is offered.
  function showWin(won: boolean, kicker: string, title: string, message: string, action: string, ending = false) {
    const win = get('win');
    if (won && run().passage.won && !inFilm() && win.hidden) {
      text(get('win-kicker'), kicker);
      letter(get('win-title'), title);
      text(get('win-message'), message);
      text(get('again'), action);
      const toTitle = get('to-title');
      toTitle.hidden = !ending || onlineSeat() !== undefined;
      get('again').classList.toggle('quiet', !toTitle.hidden);
      get('end-links').hidden = !ending;
      win.hidden = false;
      (toTitle.hidden ? get('again') : toTitle).focus();
    }
  }

  return { text, updateHud };
}
