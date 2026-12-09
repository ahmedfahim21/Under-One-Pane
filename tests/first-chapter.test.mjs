import { archiveRoute, nextArchiveMark, grow, vineTip, attachedVinePoint, reelWind, furniture, drawerHeight, handle } from '../src/campaign/bridge/archive.ts';
import { newPassage } from '../src/campaign/workshop-state.ts';
import { prompts } from '../src/campaign/workshop-prompts.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import bank from '../assets/audio/manifest.json' with { type: 'json' };
import { dialogueTrack } from '../src/audio/voice.ts';
import {
  newPollinator,
  clawDrop,
  perchTop,
  pressPerch,
  fly,
  flowerPosition,
  species,
  specimens,
} from '../src/campaign/expeditions/pollinator.ts';
import { sequences, fieldDuration, fieldScene } from '../src/campaign/expeditions/field-scenes.ts';
import { passageBeat, walkingLine } from '../src/campaign/story.ts';
import { reels } from '../src/campaign/films.ts';
import { newMatch, finishFilm, chapterCommand, tickMatch } from '../src/campaign/match.ts';
import { newFieldwork } from '../src/campaign/expeditions/fieldwork.ts';
import { fieldCamera } from '../src/render/field-camera.ts';
import { defaults, decodePreferences } from '../src/ui/preferences.ts';
import { neutral } from '../src/core/player.ts';

const dt = 1 / 30;
const tool = { ...neutral, action: true },
  folded = { ...neutral, jump: true };

test('Nell holds the moving perch while Ivo takes a single impression and carries it away', () => {
  const moth = newPollinator();
  Object.assign(moth, flowerPosition(2, 0));
  moth.x += 1.5;
  assert.equal(fly(moth, tool, neutral, dt), false);
  assert.equal(moth.pollen, 0);
  fly(moth, neutral, folded, dt);
  assert.equal(fly(moth, tool, folded, dt), false);
  for (let i = 0; i < 90 && !moth.landed; i++) fly(moth, neutral, folded, dt);
  fly(moth, neutral, folded, dt);
  assert.ok(moth.landed);
  assert.ok(fly(moth, tool, folded, dt));
  for (let i = 0; i < 90; i++) assert.equal(fly(moth, tool, folded, dt), false);
  assert.equal(moth.page, 0);
  assert.equal(moth.pollen, species[2].mask);
  const flower = flowerPosition(2, moth.clock);
  assert.ok(Math.hypot(moth.x - flower.x, moth.z - flower.z) < 0.03);
  for (let i = 0; i < 90; i++) fly(moth, neutral, tool, dt);
  assert.equal(moth.perched, -1);
  assert.ok(moth.speed > 5);
  assert.equal(moth.pollen, species[2].mask);
});

test('the press requires the correct pollen, folded wings, and a new tool press', () => {
  const moth = newPollinator();
  assert.equal(fly(moth, tool, folded, dt), false);
  assert.equal(moth.page, 0);
  moth.pollen = specimens[0];
  fly(moth, neutral, neutral, dt);
  assert.equal(fly(moth, tool, neutral, dt), false);
  assert.equal(moth.pollen, specimens[0]);
  for (let i = 0; i < 90 && !moth.landed; i++) fly(moth, neutral, folded, dt);
  assert.ok(fly(moth, tool, folded, dt));
  assert.equal(moth.page, 1);
  assert.equal(moth.pollen, 0);
  assert.equal(fly(moth, tool, folded, dt), false);
  assert.equal(moth.page, 1);
});

test('opening the atlas in Ivo’s pane leaves Nell’s landing camera on the moth', () => {
  const render = [fieldCamera(), fieldCamera()];
  const cameras = [new PerspectiveCamera(48, 0.75, 0.1, 240), new PerspectiveCamera(48, 0.75, 0.1, 240)];
  const f = newFieldwork();
  Object.assign(f.moth, { x: 18, z: -12 });
  function frame(charts) {
    render.forEach((fn, i) =>
      fn(cameras[i], 'bridge', f, i, { x: 18, y: 1, z: -12 }, { yaw: 0, pitch: 0, chart: charts[i] }, dt),
    );
  }
  frame([false, false]);
  const landing = cameras[1].position.clone();
  for (let i = 0; i < 70; i++) frame([true, false]);
  assert.ok(cameras[0].position.y > 90);
  assert.ok(cameras[1].position.distanceTo(landing) < 0.00001);
  assert.ok(cameras[1].layers.isEnabled(2));
  assert.ok(cameras[0].layers.isEnabled(1));
  for (let i = 0; i < 70; i++) frame([false, false]);
  assert.ok(cameras[0].position.y < 20);
});

test('dispatch holds the session until the last shot or a deliberate skip, then opens the cart once', () => {
  const match = newMatch();
  finishFilm(match);
  const session = match.session;
  session.state.won = true;
  session.passage.won = true;
  session.travelling = true;
  tickMatch(match, neutral, neutral, dt);
  assert.equal(match.rideFilm, 'arrival');
  const skipped = structuredClone(match),
    before = structuredClone(session);
  chapterCommand(match, 'next');
  assert.deepEqual(match.session, before);
  tickMatch(match, tool, tool, fieldDuration('dispatch') - 0.01);
  assert.equal(match.rideFilm, 'arrival');
  assert.deepEqual(match.session, before);
  tickMatch(match, tool, tool, 0.02);
  finishFilm(skipped);
  assert.deepEqual(match, skipped);
  assert.equal(match.session.travelling, false);
  chapterCommand(match, 'next');
  assert.equal(match.session.chapter, 'cart');
  assert.equal(match.reel, 'cart');
  const cart = structuredClone(match);
  chapterCommand(match, 'next');
  assert.deepEqual(match, cart);
});

test('each voiced shot has a matching local recording and enough time to finish', () => {
  const voices = bank.entries.filter((e) => e.kind === 'dialogue');
  const byLine = new Map(voices.map((e) => [e.hook, e]));
  assert.equal(byLine.size, 40);
  for (const shot of [...Object.values(reels).flat(), ...Object.values(sequences).flat()]) {
    if (!/^(Ivo|Nell)\s*·/.test(shot.line)) continue;
    const recording = byLine.get(shot.line);
    assert.ok(recording, shot.line);
    const duration = shot.duration ?? shot.seconds;
    assert.ok(recording.seconds + 0.84 <= duration, shot.line + ' needs a beat before the cut');
    assert.ok(shot.line.split('·')[1].trim().split(/\s+/).length * 0.39 + 0.84 <= duration);
  }
});

test('every district arrival explains the handoff, including workshop floors inside a rooftop leg', () => {
  for (const chapter of ['bridge', 'cart', 'shutter']) {
    const p = newPassage(chapter);
    const beats = [];
    for (let stage = 0; stage < 8; stage++) {
      p.district.stage = stage;
      beats.push(passageBeat(p));
      if (stage === 2) { p.finale = true; beats.push(passageBeat(p)); }
      if (stage === 4) {
        if (chapter === 'bridge') { p.sorting.round = 3; beats.push(passageBeat(p)); }
        p.district.workshopComplete = true;
        beats.push(passageBeat(p));
      }
      if (stage === 7 && chapter === 'shutter') {
        p.district.field.music.active = true;
        beats.push(passageBeat(p));
      }
    }
    assert.ok(beats.every(line => line.length > 20));
    assert.equal(new Set(beats).size, beats.length);
  }
  assert.equal(fieldScene('launch', 'bridge'), undefined);
  assert.equal(fieldScene('drawers', 'bridge'), 'drawers');
});

test('walking dialogue starts after the reveal and remains captioned through the last word', () => {
  for (let stage = 0; stage < 8; stage++) {
    const entry = bank.entries.find(e => e.id === 'vo-walk-' + (stage + 1));
    assert.equal(walkingLine('bridge', stage, 0.54), '');
    assert.equal(walkingLine('bridge', stage, 0.55), entry.hook);
    assert.equal(walkingLine('bridge', stage, 0.55 + entry.seconds + 0.8), entry.hook);
    assert.equal(walkingLine('bridge', stage, 15), '');
  }
});

test('an obsolete audio decode cannot speak over the next shot; resume uses the shot clock', async () => {
  const pending = [],
    starts = [],
    stops = [],
    nodes = [];
  const ctx = {
    state: 'running',
    currentTime: 3,
    createBufferSource() {
      const node = {
        connect() {},
        disconnect() {},
        start(_, offset) {
          starts.push(offset);
        },
        stop() {
          stops.push(node);
        },
      };
      nodes.push(node);
      return node;
    },
  };
  const track = dialogueTrack(
    () => ctx,
    () => ({}),
    () => new Promise((resolve) => pending.push(resolve)),
  );
  const lines = bank.entries.filter((e) => e.kind === 'dialogue').slice(0, 2);
  track.say(lines[0].hook, 0);
  track.stop();
  track.say(lines[1].hook, 0.7);
  ctx.currentTime = 3.3;
  pending[0]({ duration: 5 });
  pending[1]({ duration: 5 });
  await Promise.resolve();
  assert.equal(starts.length, 1);
  assert.ok(Math.abs(starts[0] - 1) < 0.0001);
  track.say(lines[1].hook, 1.1);
  assert.equal(pending.length, 2);
  track.stop();
  track.stop();
  assert.deepEqual(stops, [nodes[0]]);
});
test('preference decoding preserves silence, bounds sensitivity, and rejects corrupt storage', () => {
  assert.deepEqual(decodePreferences(null), defaults);
  assert.deepEqual(
    decodePreferences(
      '{"master":0,"sensitivity":900,"voice":-15,"captions":false,"largeText":"yes","other":3}',
    ),
    { ...defaults, master: 0, sensitivity: 200, voice: 0, captions: false },
  );
  assert.throws(() => decodePreferences('{'));
  assert.throws(() => decodePreferences('false'));
});

test('all six flowers and the press support the claws at rest and release them on takeoff', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120])
    for (let site = -1; site < species.length; site++) {
      const s = newPollinator(),
        target = site < 0 ? pressPerch : flowerPosition(site, 0);
      Object.assign(s, { ...target, altitude: 3.45, speed: 0.7 });
      for (let t = 0; t < 2 / dt; t++) {
        const before = s.altitude;
        fly(s, neutral, folded, dt);
        assert.ok(before - s.altitude <= 2.2 * dt + 1e-8);
        assert.ok(s.altitude >= perchTop(site) + clawDrop - 1e-8);
      }
      assert.equal(s.landed, true);
      assert.equal(s.altitude, perchTop(site) + clawDrop);
      const y = s.altitude;
      fly(s, neutral, tool, dt);
      assert.equal(s.landed, false);
      assert.ok(s.altitude > y && s.altitude - y <= 2.7 * dt + 1e-8);
    }
});

test('Nell bends the attached stem with the handle while the planted end holds its position', () => {
  const s = newPassage('bridge');
  s.hooked = true;
  s.points = Array.from({ length: 31 }, (_, i) => ({ x: -4 + i * 0.05, y: 1.12 }));
  const original = structuredClone(s.points);
  s.checkpoint = 1;
  const drums = furniture(s.checkpoint);
  for (const z of [-1, 1]) {
    for (let frame = 0; frame < 60; frame++) grow(s, neutral, { ...tool, z }, dt);
    const end = attachedVinePoint(s, 30, drums);
    const near = attachedVinePoint(s, 26, drums);
    assert.ok(-z * (end.y - 1.12) > 0.59);
    assert.equal(end.y, vineTip(s).y + s.drawerLift);
    assert.ok(-z * (near.y - 1.12) > 0.4 && Math.abs(near.y - 1.12) < Math.abs(end.y - 1.12));
    assert.deepEqual(attachedVinePoint(s, 0, drums), original[0]);
    assert.deepEqual(s.points, original);
  }
});

test('the moving drawer stops at drum contact, releases under opposite wind, and reels freely with clearance', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
    const s = newPassage('bridge');
    // Approach the high drum from the right with the envelopes raised toward its curved face.
    s.hooked = true;
    s.points = Array.from({ length: 133 }, (_, i) => ({ x: -4 + i * 0.05, y: 2.1 }));
    for (let frame = 0; frame < 2 / dt && !s.notice; frame++) grow(s, folded, { ...tool, z: -1 }, dt);
    assert.match(s.notice, /caught/);
    const contact = vineTip(s).x;
    const count = s.points.length;
    for (let i = 0; i < 0.5 / dt; i++) grow(s, folded, { ...tool, z: -1 }, dt);
    assert.equal(s.points.length, count);
    for (let i = 0; i < 1.1 / dt; i++) {
      grow(s, folded, { ...tool, z: 1 }, dt);
      const tip = attachedVinePoint(s, s.points.length - 1, furniture(0));
      const drum = furniture(0)[1];
      for (const [left, right, bottom, top] of [[-0.19, 0.71, -0.345, -0.015], [-0.01, 0.59, -0.11, 0.197]]) {
        const dx = Math.max(tip.x + left - drum.x, drum.x - tip.x - right, 0);
        const dy = Math.max(tip.y + bottom - drum.y, drum.y - tip.y - top, 0);
        assert.ok(Math.hypot(dx, dy) >= drum.r + 0.025 - 1e-8);
      }
    }
    assert.ok(vineTip(s).x < contact - 1);
    // Directly under the drum with ample height clearance, neutral wind must never snag.
    const countBefore = s.points.length;
    s.drawerLift = 0;
    for (const point of s.points) point.y = 1.65;
    for (let frame = 0; frame < 0.1 / dt; frame++) grow(s, folded, neutral, dt);
    assert.ok(s.points.length < countBefore);
    assert.equal(s.notice, '');
  }
});

test('following the archive guide grows a legal vine to every handle and reels all four drawers home', () => {
  const s = newPassage('bridge');
  s.district.stage = 2;
  const hooked = new Set();
  for (let frame = 0; frame < 9000 && !s.finale; frame++) {
    const p = vineTip(s);
    const route = archiveRoute(s.checkpoint);
    if (s.hooked) {
      hooked.add(s.checkpoint);
      assert.match(prompts(s)[0], /hooked/);
      grow(s, folded, { ...tool, z: reelWind(s) }, dt);
    } else {
      const i = nextArchiveMark(s.checkpoint, p.x);
      const target = route[i];
      const angle = Math.atan2(target.y - p.y, target.x - p.x);
      const error = angle - s.angle;
      if (i < 2) {
        const drum = furniture(s.checkpoint)[i];
        assert.ok(Math.abs(drum.y - target.y) > drum.r + 0.09);
        assert.ok(prompts(s)[2].includes(drum.y < target.y ? 'above' : 'below'));
      } else {
        assert.deepEqual(target, { x: handle.x, y: drawerHeight(s.checkpoint) });
      }
      grow(s, { ...neutral, action: Math.abs(error) < 0.15 },
        { ...tool, z: Math.abs(error) > 0.035 ? -Math.sign(error) : 0 }, dt);
    }
  }
  assert.deepEqual([...hooked], [0, 1, 2, 3]);
  assert.equal(s.checkpoint, 4);
  assert.equal(s.faults, 0);
  assert.equal(s.finale, true);
});
