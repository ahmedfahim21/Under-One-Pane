import { barScore, eighth } from '../campaign/shutter/carillon.ts';
import { dialogueTrack } from './voice.ts';
import { defaults, type Preferences } from '../ui/preferences.ts';
import { mechanismSounds } from './mechanisms.ts';
import manifest from '../../assets/audio/manifest.json' with { type: 'json' };
import { gameAssets } from '../assets/game-assets.ts';
import { expeditionActive, decks } from '../campaign/rooftops/traversal.ts';
import type { CampaignSession } from '../campaign/session.ts';
import type { Control } from '../core/player.ts';
import { footsteps } from './movement.ts';

type Cue = 'grow' | 'hold' | 'checkpoint' | 'retry' | 'secure' | 'finish';
// The carillon is played by the gardeners. Keep its count-in and pitches exposed.
export function scoreLevel(s: CampaignSession, film: boolean) {
  if (s.travelling && s.chapter === 'shutter' && s.passage.district.field.music.active) return 0;
  if (film) return 0.88;
  if (s.travelling) return s.passage.district.stage === 7 ? 0.78 : 0.56;
  switch (s.chapter) {
    case 'bridge': return s.state.latched ? 0.96 : s.state.blowing ? 0.88 : 0.68;
    case 'cart': return 0.62 + Math.min(Math.abs(s.cart.speed) * 0.08, 0.28);
    case 'shutter': return s.shutter.secured ? 0.85 : 0.62;
  }
}
const groups = new Map<string, string[]>();
for (const entry of manifest.entries) {
  const group = entry.variantOf || entry.id;
  if (!groups.has(group)) groups.set(group, []);
  groups.get(group)!.push(entry.id);
}
export function createFeedback(screenSide: (role: number) => number = (role) => role) {
  const mechanisms = mechanismSounds();
  let audio: AudioContext | undefined,
    master: GainNode,
    previewBus: GainNode,
    paused = false,
    epoch = 0;
  let options = { ...defaults },
    effects: GainNode,
    atmos: GainNode,
    voice: GainNode,
    musicBus: GainNode;
  const scheduled = new Set<AudioBufferSourceNode>();
  const speech = dialogueTrack(
    () => (paused ? undefined : audio),
    () => voice,
    buffer,
  );
  const preview = dialogueTrack(
    () => audio,
    () => previewBus,
    buffer,
  );
  let previewCount = 0;
  const decoded = new Map<string, Promise<AudioBuffer>>();
  const previousVariant = new Map<string, string>(),
    lastSound = new Map<string, number>();
  const loops = new Map<string, { gain: GainNode; source: AudioBufferSourceNode; level: number }>();
  let walkers = [footsteps(), footsteps()],
    location = '',
    lastMix = -Infinity,
    fanActive = false,
    lastThunder = 0;
  function buffer(id: string) {
    const old = decoded.get(id);
    if (old) return old;
    const context = audio!;
    // decodeAudioData takes ownership of its buffer, so it gets a copy of the shared download.
    const assets = gameAssets();
    const work = assets.ready.then(() => context.decodeAudioData(assets.bytes('audio-' + id).slice().buffer));
    decoded.set(id, work);
    return work;
  }
  let underDialogue = false;
  function mix() {
    if (!audio) return;
    master.gain.setTargetAtTime(paused ? 0 : options.master / 100, audio.currentTime, 0.035);
    previewBus.gain.setTargetAtTime((options.master * options.voice) / 10000, audio.currentTime, 0.035);
    for (const [bus, level] of [
      [effects, options.effects * (underDialogue ? 0.78 : 1)],
      [atmos, options.ambience * (underDialogue ? 0.52 : 1)],
      [voice, options.voice],
      [musicBus, options.music * (underDialogue ? 0.44 : 1)],
    ] as const)
      bus.gain.setTargetAtTime(level / 100, audio.currentTime, underDialogue ? 0.08 : 0.24);
  }
  function enable() {
    if (!audio) {
      audio = new AudioContext();
      master = audio.createGain();
      master.connect(audio.destination);
      previewBus = audio.createGain();
      previewBus.connect(audio.destination);
      effects = audio.createGain();
      atmos = audio.createGain();
      voice = audio.createGain();
      musicBus = audio.createGain();
      for (const bus of [effects, atmos, voice, musicBus]) bus.connect(master);
      mix();
    }
    if (audio.state === 'suspended')
      void audio.resume().catch((e) => console.error('Could not resume Under One Pane audio', e));
  }
  function effect(group: string, side = -1, gain = 1) {
    if (!audio || paused || audio.state !== 'running') return;
    const ids = groups.get(group);
    if (!ids) throw Error('Unknown Under One Pane sound ' + group);
    const key = group + side,
      t = performance.now();
    const cooldown = group === 'mech-cart-brake' ? 320 : 60;
    if (t - (lastSound.get(key) ?? -Infinity) < cooldown) return;
    lastSound.set(key, t);
    const choices = ids.length > 1 ? ids.filter((id) => id !== previousVariant.get(key)) : ids;
    const id = choices[Math.floor(Math.random() * choices.length)];
    previousVariant.set(key, id);
    const generation = epoch;
    void buffer(id)
      .then((data) => {
        if (paused || generation !== epoch || performance.now() - t > 900) return;
        const source = audio!.createBufferSource();
        source.buffer = data;
        const pan = audio!.createStereoPanner();
        pan.pan.value = side < 0 ? 0 : screenSide(side) === 0 ? -0.28 : 0.28;
        const volume = audio!.createGain();
        volume.gain.value = gain;
        // Every bell is the carillon, so the music slider governs it wherever it rings.
        source.connect(volume).connect(pan).connect(id.startsWith('effort-') ? voice : id.startsWith('bell-') ? musicBus : effects);
        source.onended = () => {
          source.disconnect();
          volume.disconnect();
          pan.disconnect();
        };
        source.start();
      })
      .catch((e) => console.error('Could not play ' + id, e));
  }
  function loop(id: string, level: number, rate = 1) {
    if (!audio) return;
    let track = loops.get(id);
    if (!track && level > 0) {
      const source = audio.createBufferSource(),
        gain = audio.createGain();
      gain.gain.value = 0;
      source.loop = true;
      source.connect(gain).connect(id.startsWith('score-') ? musicBus : id.startsWith('amb-') ? atmos : effects);
      track = { source, gain, level: -1 };
      loops.set(id, track);
      void buffer(id)
        .then((data) => {
          if (loops.get(id)?.source !== source) return;
          source.buffer = data;
          source.start();
        })
        .catch((e) => console.error('Could not start ' + id, e));
    }
    if (!track) return;
    if (Math.abs(track.level - level) > 0.004) {
      track.gain.gain.setTargetAtTime(level, audio.currentTime, id.startsWith('score-') && !level ? 0.08 : 0.32);
      track.level = level;
    }
    track.source.playbackRate.setTargetAtTime(rate, audio.currentTime, 0.15);
  }
  let currentScore = '';
  function soundtrack(session: CampaignSession, film: boolean) {
    if (!audio) return;
    const id = 'score-' + session.chapter;
    if (currentScore !== id) {
      const last = loops.get(currentScore);
      if (last) {
        // Release the previous chapter's long PCM buffer after its final chord fades.
        loops.delete(currentScore);
        decoded.delete(currentScore);
        last.gain.gain.setTargetAtTime(0, audio.currentTime, 0.22);
        const release = () => { last.source.disconnect(); last.gain.disconnect(); };
        if (last.source.buffer) {
          last.source.onended = release;
          last.source.stop(audio.currentTime + 1.5);
        } else release();
      }
      currentScore = id;
    }
    loop(id, scoreLevel(session, film));
  }
  function world(session: CampaignSession, inputs: Control[], film: boolean, now: number) {
    if (!audio || paused) return;
    const speaking = speech.playing() && options.voice > 0;
    if (speaking !== underDialogue) {
      underDialogue = speaking;
      mix();
    }
    const { chapter, passage, travelling } = session;
    const e = passage.district,
      district = travelling && expeditionActive(e, passage.finale),
      outside = district && e.stage === 7;
    const here =
      chapter +
      '/' +
      (film
        ? 'film'
        : outside
          ? 'field'
          : district
            ? 'roofs' + e.stage
            : travelling
              ? 'machine'
              : 'approach');
    if (here !== location) {
      location = here;
      walkers = [footsteps(), footsteps()];
      lastThunder = now;
      fanActive = false;
      lastMix = -Infinity;
    }
    const blowing = !travelling && chapter === 'bridge' && session.state.blowing;
    if (blowing && !fanActive) effect('tool-fan-start', 1);
    fanActive = blowing;
    if (now - lastMix > 0.12) {
      lastMix = now;
      soundtrack(session, film);
      const sheltered = chapter === 'shutter' && session.shutter.secured,
        dive = outside && chapter === 'shutter' && !e.field.music.active;
      const garden = outside && chapter === 'bridge',
        speed =
          chapter !== 'cart'
            ? 0
            : outside
              ? e.field.rail.speed
              : travelling && passage.chapter === 'cart'
                ? passage.finale
                  ? passage.run.speed
                  : Math.abs(passage.velocity)
                : session.cart.speed;
      loop('amb-storm', sheltered || dive || garden ? 0 : 0.48);
      loop('amb-wind', dive || sheltered ? 0.04 : 0.22);
      loop('amb-sheltered', sheltered && !dive ? 0.6 : 0);
      loop('amb-underwater', dive ? 0.82 : 0);
      loop('amb-night-garden', garden ? 0.75 : 0);
      loop('amb-rail-roll', Math.min(0.82, speed * 0.19), 0.65 + Math.min(0.75, speed * 0.14));
      loop('tool-fan-loop', blowing ? 0.33 : 0);
      if (!dive && !sheltered && !garden && now - lastThunder > 42) {
        effect('thunder-distant-' + ((Math.floor(now / 42) % 2) + 1));
        lastThunder = now;
      }
    }
    for (const cue of mechanisms(session, film)) effect(cue.id, cue.side, cue.gain);
    if (film || outside || (travelling && !district)) return;
    const active =
      chapter === 'bridge'
        ? session.state
        : chapter === 'cart'
          ? session.cart
          : session.shutter.won && passage.won
            ? session.delivery
            : session.shutter;
    for (let i = 0; i < 2; i++) {
      if (!travelling && chapter === 'cart' && (i === 0 ? session.cart.seedAboard : session.cart.fanAboard))
        continue;
      const p = i ? active.fan : active.seed,
        runner = e.people[i];
      const foot = district
        ? { ...runner, velocity: runner.vy, ground: runner.ground >= 0, dash: (inputs[i].boost ?? 1) > 1.1 }
        : { ...p, ground: p.velocity === 0, falls: p.rescues, dash: (inputs[i].boost ?? 1) > 1.1 };
      const surface = district && runner.ground >= 0 ? decks(chapter, e.stage, i)[runner.ground].kind : '.';
      const material =
        chapter === 'cart' || surface === 'm' || surface === 'v'
          ? 'metal'
          : chapter === 'shutter' && !district
            ? 'slate'
            : 'wood';
      const gardener = i === 0 ? 'ivo' : 'nell';
      for (const cue of walkers[i](foot, material)) {
        if (cue === 'fall-start') effect('effort-' + gardener + '-fall', i, 1.12);
        else if (cue === 'land-hard') effect('effort-' + gardener + '-land', i, 0.77);
        else {
          effect(cue, i);
          if (cue === 'jump' || cue === 'jump-double') effect('effort-' + gardener + '-jump', i, 0.95);
        }
      }
    }
  }
  return {
    enable,
    speech,
    async motif(side: number) {
      const ctx = audio;
      if (!ctx || paused) return;
      const generation = epoch;
      const pitched = [
        ['bell-low-a3', 'bell-low-c4', 'bell-low-e4'],
        ['bell-high-g4', 'bell-high-a4', 'bell-high-c5'],
      ][side];
      const phrase = barScore(0)[side];
      try {
        const clips = await Promise.all(pitched.map(buffer));
        if (epoch !== generation || paused) return;
        const start = ctx.currentTime + 0.03;
        Array.from(phrase).forEach((note, i) => {
          const key = 'LCR'.indexOf(note);
          if (key < 0) return;
          const node = ctx.createBufferSource(),
            gain = ctx.createGain();
          gain.gain.value = 0.3;
          node.buffer = clips[key];
          node.connect(gain).connect(musicBus);
          scheduled.add(node);
          node.onended = () => {
            scheduled.delete(node);
            node.disconnect();
            gain.disconnect();
          };
          node.start(start + i * eighth);
        });
      } catch (e) {
        console.error('Could not play the greenhouse motif', e);
      }
    },
    setPreferences(p: Preferences) {
      options = { ...p };
      mix();
    },
    world,
    effect,
    play: (cue: Cue) => effect('cue-' + cue),
    bell: (side: number, key: number) =>
      effect(
        [
          ['bell-low-a3', 'bell-low-c4', 'bell-low-e4'],
          ['bell-high-g4', 'bell-high-a4', 'bell-high-c5'],
        ][side][key],
        side,
      ),
    setPaused(value: boolean) {
      if (paused !== value) {
        epoch++;
        for (const node of scheduled) node.stop();
        scheduled.clear();
        speech.stop();
      }
      paused = value;
      mix();
    },
    stopPreview: () => preview.stop(),
    async previewVoice() {
      enable();
      await audio!.resume();
      if (document.getElementById('page-settings')?.hidden) return;
      preview.stop();
      previewCount++;
      const sample = manifest.entries.find(
        (e) => e.id === (previewCount % 2 ? 'vo-bridge-1' : 'vo-bridge-2'),
      );
      if (!sample) throw Error('Missing voice preview');
      preview.say(sample.hook, 0);
    },
  };
}
