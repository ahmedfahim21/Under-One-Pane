import { PerspectiveCamera, Vector3 } from 'three';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { newTask, hintParts } from '../src/ui/hud.ts';
import { markerLayer } from '../src/render/seat-marker.ts';
import { reels } from '../src/campaign/films.ts';
import { POOL, alive, glow, newMote, seedBurst, stepMote } from '../src/render/motes.ts';
import { punch } from '../src/render/lens.ts';
import { chapters } from '../src/ui/title-card.ts';

test('rescue prompts track the assigned tool and jump even when their labels change', () => {
  const prompt = 'Nell · Keep K / X held. Tap L / A to catch Ivo!';
  for (const [pad, labels, action, jump] of [
    [false, { K: 'Left Shift', L: 'A' }, 'Left Shift', 'A'],
    [true, { RT: 'RB', A: 'Y' }, 'RB', 'Y'],
  ]) {
    assert.deepEqual(hintParts(prompt, pad, key => labels[key]), [
      { text: 'Keep ' }, { text: action, input: 'action' }, { text: ' held. Tap ' },
      { text: jump, input: 'jump' }, { text: ' to catch Ivo!' },
    ]);
  }
  const keys = hintParts('A missed note. Hold F / X and steer with A / D.', false, k => k);
  assert.deepEqual(keys.filter(k => k.input), [
    { text: 'F', input: 'action' }, { text: 'A / D', input: 'move' },
  ]);
  const pad = hintParts('Hold G / A and steer with WASD / stick.', true, k => k);
  assert.deepEqual(pad.map(k => k.text).join(''), 'Hold A and steer with left stick.');
});

test('an objective animates for a new task, not for a counter ticking inside one', () => {
  assert.equal(newTask('Ring the all-clear · bar 3 / 24', 'Ring the all-clear · bar 4 / 24'), false);
  assert.equal(newTask('Root a vine at the broken span.', 'Root a vine at the broken span.'), false);
  assert.equal(newTask('Root a vine at the broken span.', 'Bend the vine across the gap.'), true);
  assert.equal(newTask('', 'Root a vine at the broken span.'), true);
});

test('each seat marks its gardener on its own camera layer, clear of the field-map layers', () => {
  const layers = [markerLayer(0), markerLayer(1)];
  assert.notEqual(layers[0], layers[1]);
  // Layers 0-2 carry the scene and the moth-garden and yard chart labels.
  for (const layer of layers) assert.ok(layer > 2 && layer < 32, `layer ${layer}`);
});

test('the second bridge shot looks from the near roof across the gap to the far side', () => {
  const shot = reels.bridge[1];
  assert.equal(shot.line, 'Ivo   ·   The drawer is still over there.');
  assert.ok(shot.from[0] < 0 && shot.to[0] < 0, 'camera stays on the near roof');
  assert.ok(shot.subject[0] > 2.5, 'subject is past the inner edge of the far roof');
});

test('the stylesheet draws every colour and font size from the design tokens', async () => {
  const [theme, game, visitor] = await Promise.all(['theme.css', 'style.css', 'visitor.html'].map(name =>
    readFile(new URL('../src/ui/' + name, import.meta.url), 'utf8')));
  const css = theme + game + visitor.split('<style>')[1].split('</style>')[0];
  assert.match(visitor, /href="ui\/theme\.css"/);
  assert.doesNotMatch(game + visitor, /--brass-hi\s*:/);
  const start = css.indexOf(':root{'),
    end = css.indexOf('\n}', start);
  const rules = css.slice(0, start) + css.slice(end);
  // Hex colours live only in :root. The title art's painted fade is the one exception.
  const stray = [...rules.matchAll(/#[0-9a-f]{3,8}\b/gi)]
    .map((m) => m[0])
    .filter((hex) => !['#07141baa', '#0917208a', '#0b1a2121'].includes(hex));
  assert.deepEqual(stray, []);
  for (const size of rules.matchAll(/font-size:([^;}]+)/g))
    assert.match(size[1], /var\(--text-|em$|clamp\(|^\d+(\.\d+)?rem$/, size[0]);
  assert.doesNotMatch(rules, /font-weight:\s*[5-9]00|font-weight:\s*bold/, 'no bold for emphasis');
});

const steady = (values) => {
  let i = 0;
  return () => values[i++ % values.length];
};

test('a burst seeds exactly the asked number of motes around the origin, rising and then dying out', () => {
  const pool = Array.from({ length: POOL }, newMote);
  assert.equal(pool.filter(alive).length, 0);
  seedBurst(pool, { x: 2, y: 1, z: -1 }, 36, steady([0.1, 0.4, 0.7, 0.25]));
  const lit = pool.filter(alive);
  assert.equal(lit.length, 36);
  for (const m of lit) {
    assert.ok(Math.hypot(m.x - 2, m.z + 1) <= 0.34 + 1e-9, 'starts in a tight ring');
    assert.ok(m.y >= 1 && m.y <= 1.5);
    assert.ok(m.vy > 0, 'lifts');
    assert.equal(m.age, 0);
    assert.ok(m.life >= 1.1 && m.life <= 2);
  }
  const m = lit[0],
    start = { x: m.x, y: m.y };
  stepMote(m, 0.2);
  assert.ok(m.y > start.y, 'rises');
  assert.ok(glow(m) > 0 && glow(m) <= 1);
  for (let t = 0; t < 2.5; t += 0.05) stepMote(m, 0.05);
  assert.equal(alive(m), false);
  assert.equal(glow(m), 0);
  // A dead mote no longer moves.
  const rest = { ...m };
  stepMote(m, 0.5);
  assert.deepEqual(m, rest);
});

test('a burst on a full pool reuses the oldest motes and keeps the fresh ones', () => {
  const pool = Array.from({ length: 4 }, newMote);
  seedBurst(pool, { x: 0, y: 0, z: 0 }, 4, steady([0.5]));
  pool.forEach((m, i) => (m.age = i * 0.2));
  pool[0].tint = 9; // marks the youngest mote, which a 3-mote burst must leave alone
  seedBurst(pool, { x: 0, y: 0, z: 0 }, 3, steady([0.5]));
  assert.equal(pool[0].tint, 9);
  assert.deepEqual(
    pool.map((m) => m.age),
    [0, 0, 0, 0],
  );
  assert.deepEqual(pool.slice(1).map((m) => m.tint), [0.5, 0.5, 0.5]);
  assert.equal(seedBurst(pool, { x: 0, y: 0, z: 0 }, 99, steady([0.5])), undefined);
  assert.equal(pool.length, 4, 'the pool never grows');
});

test('the camera punch eases in, peaks once and settles back to the base framing', () => {
  assert.equal(punch(-1), 0);
  assert.equal(punch(0), 0);
  assert.equal(punch(0.14), 1);
  assert.ok(punch(0.07) > 0 && punch(0.07) < 1);
  assert.ok(punch(0.5) < punch(0.2));
  assert.ok(punch(2) < 0.01);
  assert.equal(punch(Infinity), 0);
});

test('every chapter has a title card with its own number and line', () => {
  assert.deepEqual(Object.keys(chapters), ['bridge', 'cart', 'shutter']);
  const cards = Object.values(chapters);
  assert.deepEqual(
    cards.map((c) => c.title),
    ['The Vine Bridge', 'Runaway Cart', 'The Last Shutter'],
  );
  assert.equal(new Set(cards.map((c) => c.folio)).size, 3);
  for (const c of cards) assert.ok(c.line.length > 10 && c.line.length < 60, c.line);
});

import { newMatch, finishFilm, tickMatch } from '../src/campaign/match.ts';
import { restartChapter, newSession } from '../src/campaign/session.ts';
import { neutral } from '../src/core/player.ts';
import { chapterCues, chapterMoment } from '../src/app/chapter-cues.ts';
import { footholds, latchSpot } from '../src/campaign/shutter/footholds.ts';
import { kicked, lens } from '../src/render/lens.ts';

const frame = (m, a = neutral, b = neutral) => {
  const chapter = m.session.chapter,
    was = chapterMoment(m.session, chapter);
  tickMatch(m, a, b, 1 / 60);
  return chapterCues(chapter, was, chapterMoment(m.session, chapter));
};

test('winning the bridge earns its finish cue in the same frame the journey starts', () => {
  const m = newMatch();
  finishFilm(m);
  const s = m.session.state;
  Object.assign(s, { growth: 1, bend: 1, latched: true });
  Object.assign(s.seed, { x: 5.7, z: -0.3 });
  Object.assign(s.fan, { x: 5.4, z: 0.4 });
  assert.deepEqual(frame(m), ['finish']);
  assert.equal(m.session.travelling, true);
  assert.equal(m.rideFilm, 'launch');
  assert.deepEqual(frame(m), [], 'the cue does not repeat on the next frame');
});

test('securing the shutter earns its secure cue in the same frame the journey starts', () => {
  const m = newMatch();
  m.session = restartChapter(newSession(), 'shutter');
  finishFilm(m);
  const s = m.session.shutter;
  Object.assign(s, { grown: footholds.length, leafTime: 1, opening: 0.66 });
  Object.assign(s.seed, { x: latchSpot.x, y: latchSpot.y, z: latchSpot.z });
  assert.deepEqual(frame(m, { ...neutral, action: true }), ['secure']);
  assert.equal(m.session.travelling, true);
});

test('each chapter cue fires once, on the frame its change happens', () => {
  const moment = (over) => ({
    growth: 0, lowered: false, latched: false, bumpers: 0, crossings: 0,
    retrying: false, footholds: 0, secured: false, won: false, ...over,
  });
  const calm = moment();
  assert.deepEqual(chapterCues('bridge', calm, moment({ growth: 0.02 })), ['grow']);
  assert.deepEqual(chapterCues('bridge', moment({ growth: 0.5 }), moment({ growth: 0.6 })), []);
  assert.deepEqual(chapterCues('bridge', calm, moment({ lowered: true })), ['hold']);
  assert.deepEqual(chapterCues('cart', calm, moment({ bumpers: 1, crossings: 1 })), ['grow', 'checkpoint']);
  assert.deepEqual(chapterCues('cart', calm, moment({ retrying: true })), ['retry']);
  assert.deepEqual(chapterCues('cart', moment({ retrying: true }), moment({ retrying: true })), []);
  assert.deepEqual(chapterCues('shutter', calm, moment({ footholds: 1 })), ['grow']);
  assert.deepEqual(chapterCues('shutter', calm, moment({ secured: true, won: true })), ['secure', 'finish']);
  // Another chapter's fields never cue: the cart does not grow from a shutter foothold.
  assert.deepEqual(chapterCues('cart', calm, moment({ footholds: 1, latched: true, lowered: true })), []);
});

test('every gameplay camera scales its own field of view by the shared punch', () => {
  assert.equal(lens.scale, 1);
  assert.equal(kicked(42), 42);
  lens.scale = 0.95;
  try {
    assert.ok(Math.abs(kicked(48) - 45.6) < 1e-9);
    assert.ok(Math.abs(kicked(44) - 41.8) < 1e-9);
  } finally {
    lens.scale = 1;
  }
});

import { glyphs, kern, setWord, wordWidth, WEIGHT } from '../src/ui/lettering.ts';

test('the title lettering has a glyph for every title the game sets in it', async () => {
  const hud = await readFile(new URL('../src/ui/hud.ts', import.meta.url), 'utf8');
  // The third argument of each showWin call is the win title.
  const wins = [...hud.matchAll(/showWin\(\s*[^,]+,\s*'[^']*',\s*'([^']*)'/g)].map((m) => m[1]);
  assert.deepEqual(wins, ['First light', 'Under cover', 'The archive is packed']);
  const titles = [...wins, ...Object.values(chapters).map((c) => c.title), 'Under One Pane', 'Paused', 'One Pane'];
  for (const title of titles)
    for (const word of title.toUpperCase().split(/\s+/)) assert.ok(setWord(word).width > 0, word);
});

test('the lettering lays glyphs left to right on the cap grid and refuses a glyph it lacks', () => {
  const { parts, width } = setWord('HI');
  assert.equal(parts.length, 2);
  assert.equal(width, glyphs.H.width + 7 + glyphs.I.width);
  assert.equal(wordWidth('HI'), width);
  // The I is the H's stem moved one H and one track to the right.
  assert.equal(parts[1].path, `M${glyphs.H.width + 7 + WEIGHT / 2} ${WEIGHT / 2}V${100 - WEIGHT / 2}`);
  assert.throws(() => setWord('H€'), /no glyph for "€"/);
  for (const [ch, g] of Object.entries(glyphs)) assert.ok(g.width >= WEIGHT && g.width <= 90, ch);
});

test('open letter pairs close up and straight pairs keep the plain track', () => {
  assert.equal(kern('H', 'E'), 0);
  assert.ok(kern('T', 'T') < 0);
  assert.ok(kern('A', 'V') < kern('T', 'O'));
  assert.ok(wordWidth('TA') < glyphs.T.width + glyphs.A.width + 7);
  assert.equal(wordWidth('HE'), glyphs.H.width + glyphs.E.width + 7);
});

import { filmDuration, followingReel } from '../src/campaign/films.ts';
import { rollOffset, ROLL_START, ROLL_STOP, veil } from '../src/ui/credits.ts';

test('only the dawn film hands on, and it hands on to a wordless closing film', () => {
  assert.equal(followingReel('dawn'), 'closing');
  for (const reel of ['bridge', 'cart', 'shutter', 'closing']) assert.equal(followingReel(reel), null);
  assert.ok(reels.closing.length > 0);
  assert.ok(reels.closing.every((shot) => shot.line === ''));
  assert.ok(filmDuration('closing') >= 20, 'long enough for the credits to be read');
});

test('a skipped dawn film still plays the closing film, and skipping that reaches the end card', () => {
  const m = newMatch();
  m.reel = 'dawn';
  m.filmTime = 2;
  finishFilm(m);
  assert.equal(m.reel, 'closing');
  assert.equal(m.filmTime, 0);
  finishFilm(m);
  assert.equal(m.reel, null);
  m.rideFilm = 'launch';
  finishFilm(m);
  assert.equal(m.reel, null);
  assert.equal(m.rideFilm, null);
});

test('the credits rise from below the frame and rest with the last block centred', () => {
  const frame = 800,
    roll = 3000,
    last = 200;
  assert.equal(rollOffset(0, frame, roll, last), frame);
  assert.equal(rollOffset(ROLL_START, frame, roll, last), frame);
  const rest = frame / 2 - (roll - last / 2);
  assert.equal(rollOffset(ROLL_STOP, frame, roll, last), rest);
  assert.equal(rollOffset(1, frame, roll, last), rest);
  // The last block's centre sits at the middle of the frame once the roll rests.
  assert.equal(rest + roll - last / 2, frame / 2);
  const mid = (ROLL_START + ROLL_STOP) / 2;
  assert.equal(rollOffset(mid, frame, roll, last), (frame + rest) / 2);
  assert.ok(rollOffset(0.3, frame, roll, last) > rollOffset(0.6, frame, roll, last), 'moves up over time');
  assert.equal(veil(0), 0);
  assert.equal(veil(ROLL_START), 1);
  assert.equal(veil(1), 1);
  assert.ok(veil(ROLL_START / 2) > 0 && veil(ROLL_START / 2) < 1);
});

test('the maker links open safely in the credits and on the end card', async () => {
  const html = await readFile(new URL('../src/ui/index.html', import.meta.url), 'utf8');
  const links = [...html.matchAll(/<a href="([^"]+)"([^>]*)>/g)].filter(([, href]) => !href.startsWith('http://localhost'));
  const hrefs = links.map(([, href]) => href);
  for (const href of [
    'https://ahmedfahim.dev/',
    'https://github.com/ahmedfahim21',
    'https://x.com/ahmedfahim21_',
  ])
    assert.equal(hrefs.filter((h) => h === href).length, 2, href);
  assert.doesNotMatch(html, /sponsor|donat/i, 'no donation links');
  for (const [, , attrs] of links) {
    assert.match(attrs, /target="_blank"/);
    assert.match(attrs, /rel="noopener"/);
  }
  assert.match(html, /<button id="to-title" type="button" hidden>Return to title<\/button>/);
  assert.match(html, /<p id="end-links" class="maker" hidden>/);
  assert.match(html, /<div id="closing" hidden inert>/);
  assert.match(html, /<dt>Made by<\/dt><dd>Fahim Ahmed/);
});

import { logoSvg, logos } from '../src/ui/logos.ts';

test('every maker logo link names a known mark and has its own label', async () => {
  const html = await readFile(new URL('../src/ui/index.html', import.meta.url), 'utf8');
  const marked = [...html.matchAll(/<a [^>]*data-logo="([^"]+)"[^>]*>/g)];
  assert.equal(marked.length, 4, 'GitHub and X in the credits and ending');
  for (const [tag, key] of marked) {
    assert.ok(key in logos, key);
    assert.match(tag, /aria-label="[^"]+"/);
    assert.match(tag, /<a [^>]*><\/a>|>$/);
  }
  assert.equal(logos.github.title, 'GitHub');
  assert.equal(logos.x.title, 'X');
  const svg = logoSvg('x');
  assert.match(svg, /^<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M[^"]+"\/><\/svg>$/);
  assert.ok(svg.includes(logos.x.path));
  assert.throws(() => logoSvg('mastodon'), /No logo named "mastodon"/);
});

import { legFrames, legJoints } from '../src/render/gardener-legs.ts';

test('in the air the trailing leg tucks with its knee up instead of kicking its shin back past horizontal', () => {
  const deg = (r) => (r * 180) / Math.PI;
  for (const hip of [0.36, 0.44]) {
    for (const frame of [legFrames.rise, legFrames.crest, legFrames.reach]) {
      const shin = deg(legJoints(frame, -1, hip).calf);
      assert.ok(shin > -70, `hip ${hip} frame ${frame}: trailing shin at ${shin.toFixed(0)}°`);
    }
    const crest = legJoints(legFrames.crest, -1, hip);
    assert.ok(deg(crest.thigh) > 45, 'the trailing knee lifts at the crest');
    assert.ok(crest.ay > 0.2, 'the trailing boot still clears the ground at the crest');
    assert.ok(deg(legJoints(legFrames.crest, 1, hip).thigh) > 80, 'the leading knee still tucks');
  }
});

import { newPassage } from '../src/campaign/workshop-state.ts';
import { archiveFanFrame, archiveWall, cabinetFrame, catalogueFronts, drawerSlot, opensFor, seedHouseFrame } from '../src/render/archive-room.ts';
import { drawerHeight, furniture } from '../src/campaign/bridge/archive.ts';

test('the archive cabinet stands on the floor and opens one slot for each bay drawer', () => {
  assert.equal(cabinetFrame.floor, 0);
  for (const f of catalogueFronts) {
    assert.ok(f.x0 >= cabinetFrame.left - 1e-9 && f.x1 <= cabinetFrame.right + 1e-9);
    assert.ok(f.y0 >= cabinetFrame.floor && f.y1 <= cabinetFrame.top);
  }
  for (let bay = 0; bay < 4; bay++) {
    const height = drawerHeight(bay),
      slot = drawerSlot(height);
    // The bay drawer sits inside the cabinet's outline.
    assert.ok(slot.x0 >= cabinetFrame.left && slot.x1 <= cabinetFrame.right, `bay ${bay} x`);
    assert.ok(slot.y0 >= cabinetFrame.floor && slot.y1 <= cabinetFrame.top, `bay ${bay} y`);
    const open = catalogueFronts.filter((f) => opensFor(f, height));
    assert.ok(open.length >= 2 && open.length <= 6, `bay ${bay} opens ${open.length}`);
    // Every point of the slot is clear of shut fronts, so the drawer never cuts through one.
    for (const f of catalogueFronts.filter((f) => !opensFor(f, height))) {
      const x = Math.min(f.x1, slot.x1) - Math.max(f.x0, slot.x0),
        y = Math.min(f.y1, slot.y1) - Math.max(f.y0, slot.y0);
      assert.ok(x <= 0.04 || y <= 0.04, `bay ${bay}: a shut drawer crosses the slot`);
    }
    // The drums the vine curls around never reach the cabinet.
    for (const drum of furniture(bay)) assert.ok(drum.x + drum.r < cabinetFrame.left, `bay ${bay} drum`);
  }
  // The vine grows in the z = 0.22 plane, in front of the cabinet face; the wall stands behind it.
  assert.ok(cabinetFrame.front < 0.22 - 0.068);
  assert.ok(archiveWall.z < cabinetFrame.back);
});

test('the archive fan view keeps Nell and the live tip in frame on every drawer', () => {
  for (const aspect of [0.5, 0.97, 1.6]) {
    for (const height of [0.3, 1.12, 4, ...[0, 1, 2, 3].map(drawerHeight)]) {
      for (const tipX of [-4, -1.8, 0, 3.6]) {
        const frame = archiveFanFrame(tipX, height, 4.54, aspect);
        const camera = new PerspectiveCamera(39, aspect, 0.06, 95);
        const dist = Math.max(4.8, frame.span / (2 * Math.tan(39 * Math.PI / 360) * aspect));
        camera.position.set(frame.x + 0.45, frame.y + 1.16, dist);
        camera.lookAt(frame.x, frame.y, 0);
        camera.updateMatrixWorld();
        for (const point of [[4.54, 0, 0.94], [4.54, 1.65, 0.94], [4.99, 0.7, 1.17], [tipX, height, 0.22]]) {
          const p = new Vector3(...point).project(camera);
          assert.ok(Math.abs(p.x) < 0.94 && Math.abs(p.y) < 0.94 && p.z > -1 && p.z < 1,
            'The fan, gardener and vine tip must clear the pane edges');
        }
      }
    }
  }
});


test('sorting and packing keep each operator, tool and active target inside the pane', () => {
  for (const aspect of [0.5, 0.89, 1, 1.6]) {
    for (const role of [0, 1]) {
      const passage = newPassage('bridge');
      const { sorting, packing } = passage;
      function check(actor, left, right, top) {
        const frame = seedHouseFrame(passage, role, actor, aspect);
        const camera = new PerspectiveCamera(39 * 0.933, aspect, 0.06, 95);
        const distance = Math.max(4.8, frame.span / (2 * Math.tan(39 * Math.PI / 360) * aspect));
        camera.position.set(frame.x + (role ? 0.45 : -0.45), frame.y + 1.16, distance);
        camera.lookAt(frame.x, frame.y, 0);
        camera.updateMatrixWorld();
        for (const point of [[actor, 0, 0.94], [actor, 1.7, 0.94],
          [actor - 0.5, 0.7, 1.15], [actor + 0.5, 0.7, 1.15],
          [left, 0.5, 0.24], [right, 0.5, 0.24], [(left + right) / 2, top, 0.17]]) {
          const p = new Vector3(...point).project(camera);
          assert.ok(Math.abs(p.x) < 0.95 && Math.abs(p.y) < 0.95 && p.z > -1 && p.z < 1,
            JSON.stringify({ aspect, role, point, left, right, top, projected: p.toArray() }));
        }
      }
      for (const chute of [-2.3, 0, 1.6]) {
        sorting.chute = chute;
        for (const basket of role ? [-2.65, 2.65] : [0]) {
          for (const sample of [chute, -3.1, 3.1]) {
            Object.assign(sorting, { round: basket < 0 ? 1 : 0, flight: sample !== chute, kernel: sample, chaff: sample });
            check(role ? 3.92 : chute, Math.min(chute - 0.55, basket - 0.67, sample - 0.2),
              Math.max(chute + 0.55, basket + 0.67, sample + 0.2), 4.05);
          }
        }
      }
      sorting.round = 3;
      for (const chute of [-2.75, 0, 2.75]) {
        for (const height of [0.44, 1.8, 3.3]) {
          Object.assign(packing, { x: chute, height });
          check(role ? 3.92 : chute, chute - 0.98, chute + 0.98, Math.max(2.25, height + 0.27));
        }
      }
    }
  }
});
