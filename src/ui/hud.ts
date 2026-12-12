import { deliveryHints } from '../campaign/shutter/delivery.ts';
import { atCatch, atFan, atPlanter, canLift, crossingBend, landmarks, near, type Puzzle } from '../campaign/bridge/crossing.ts';
import { laneInstruction, switches } from '../campaign/freight/railway.ts';
import type { CampaignSession } from '../campaign/session.ts';
import { footholds, openingBand } from '../campaign/shutter/footholds.ts';
import { get } from './elements.ts';
import { chapters } from './title-card.ts';
import { letter } from './lettering.ts';
import type { Control } from '../core/player.ts';

// Resolve an action before turning it into text. A remapped key can also be an
// ordinary word or the other player's default, so never infer it from a label.
export function hintParts(value: string, pad: boolean, binding: (word: string) => string) {
  const parts = value.replace(/^(Ivo|Nell) · /, '')
    .replace(/WASD \/ stick/g, pad ? 'left stick' : 'WASD')
    .replace(/A \/ D(?: or stick)?/g, pad ? 'left stick' : 'A / D')
    .replace('← → steer', pad ? 'left stick to steer' : '← → steer')
    .replace(/(Up|Down) \/ stick/g, (_, direction) => pad ? 'stick ' + direction.toLowerCase() : direction)
    .replace(/\((A|D)\) \/ stick/g, (_, key) => pad ? 'with the stick' : '(' + key + ')')
    .split(/(\b[FKGL]\b(?: \/ [XA]\b)?|\b(?:RT|WASD|[Uu]p \/ down|Up|Down|A \/ D|[AD])\b|← →)/g);
  return parts.map((part, i) => {
    if (i % 2 === 0) return { text: part };
    if (/^[FKGL]/.test(part)) {
      const jump = part[0] === 'G' || part[0] === 'L';
      const word = pad ? (jump ? 'A' : 'RT') : part[0];
      return { text: binding(word), input: jump ? 'jump' : 'action' };
    }
    // Leave the article in "A missed note" alone.
    if (part === 'A' && !/\b(?:hold|press|tap|use|with)\s+$|[(]$/i.test(parts[i - 1])) return { text: part };
    if (pad) return { text: part };
    const text = part.endsWith('/ down') ? binding('Up') + ' / ' + binding('Down') : binding(part);
    return { text, input: 'move' };
  });
}

// True when the objective names a different task, not just a counter moving within the same one.
export const newTask = (previous: string, next: string) =>
  previous.replace(/\d+/g, '#') !== next.replace(/\d+/g, '#');

export function bridgeHints(s: Puzzle): [string, string] {
  if (s.latched) return [
    near(s.seed, landmarks.finish, 1.13) ? 'At the door. Wait for Nell.' : 'Meet Nell at the greenhouse door.',
    near(s.fan, landmarks.finish, 1.13) ? 'At the door. Wait for Ivo.' : 'Release the fan and cross to the door.',
  ];
  const station = 'Stand in the blue ring by the roof vent.';
  if (s.growth < 1) return [
    atPlanter(s) ? 'Hold F / X to grow the vine.' : 'Walk to the planter in the amber ring.',
    atFan(s) ? 'Ready. Wait for Ivo to grow the vine.' : station,
  ];
  if (s.lifting) return ['Nell caught you. Let the gust carry you back.', 'Keep holding K / X until Ivo lands.'];
  if (canLift(s)) return ['Steer back to the centre. Call for a lift!', 'Keep K / X held. Tap L / A to catch Ivo!'];
  if (!s.blowing || s.bend < crossingBend) return [
    'Wait for Nell to lower the vine.',
    atFan(s) ? 'Hold K / X to bend the vine.' : station,
  ];
  return [
    atCatch(s) ? 'Press F / X to lock the brass catch.' : 'Follow the flowers to the brass catch.',
    'Hold K / X. Tap L / A if Ivo slips.',
  ];
}

export function campaignHud(
  run: () => CampaignSession,
  inFilm: () => boolean,
  inputDisplay: readonly string[],
  onlineSeat: () => number | undefined,
  binding: (seat: number, word: string, pad: boolean) => string,
) {
  const hints = [get('seed-hint'), get('fan-hint')];
  function showInputs(seed: Control, fan: Control) {
    for (let i = 0; i < hints.length; i++) {
      const input = i ? fan : seed;
      hints[i].classList.toggle('using-tool', input.action);
      hints[i].classList.toggle('jumping', input.jump);
    }
  }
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
      const pad = inputDisplay[seat] === 'pad';
      const parts = hintParts(value, pad, word => binding(seat, word, pad));
      const display = parts.map(part => part.text).join('');
      if (el.dataset.hint === display && el.dataset.source === value) return;
      el.dataset.hint = display;
      el.dataset.source = value;
      const fragment = document.createDocumentFragment();
      for (const part of parts) {
        if (part.input) {
          const key = document.createElement('kbd');
          key.dataset.input = part.input;
          key.textContent = part.text;
          fragment.append(key);
        } else fragment.append(part.text);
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
    const { won } = state;
    const [seedHint, fanHint] = bridgeHints(state);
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

  return { text, updateHud, showInputs };
}
