// Generates and masters the game's sound effects from assets/audio/brief.json.
//   node --experimental-strip-types scripts/audio.ts generate [id ...] [--force]
//   node --experimental-strip-types scripts/audio.ts master [id ...]
// generate calls ElevenLabs (ELEVENLABS_API in .env) and writes lossless masters to assets/audio/masters.
// master trims, tunes, loudness-matches, makes loops seamless and writes assets/audio/*.mp3 + manifest.json.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

type Sfx = {
  id: string;
  group: 'cue' | 'bell' | 'ambience' | 'foley' | 'tool' | 'mechanism' | 'ui';
  hook: string;
  seconds: number;
  influence: number;
  text: string;
  loop?: boolean;
  variants?: number;
  voice?: { id: string; takes: string[] };
  tuneTo?: number[];
  // Seconds of the take to keep, when the model added a second event.
  slice?: [number, number];
  // Built from another tuned effect instead of generated: [Hz, start seconds] per note.
  chime?: { from: string; notes: [number, number][] };
};
type Brief = { sfx: Sfx[] };

const root = fileURLToPath(new URL('../', import.meta.url));
const audioDir = root + 'assets/audio/';
const masters = audioDir + 'masters/';
const rate = 48000;
const brief: Brief = JSON.parse(await readFile(audioDir + 'brief.json', 'utf8'));
const [command = 'generate', ...rest] = process.argv.slice(2);
const force = rest.includes('--force');
const only = new Set(rest.filter((a) => !a.startsWith('--')));
const wanted = (id: string) => only.size === 0 || only.has(id);

function run(cmd: string, args: string[], input?: Buffer) {
  return new Promise<{ out: Buffer; err: string }>((resolve, reject) => {
    const child = spawn(cmd, args);
    const out: Buffer[] = [];
    let err = '';
    child.stdout.on('data', (d) => out.push(d));
    child.stderr.on('data', (d) => (err += d));
    child.on('error', reject);
    child.on('close', (code) =>
      code === 0 ? resolve({ out: Buffer.concat(out), err }) : reject(new Error(`${cmd} ${args.join(' ')}\n${err.slice(-2000)}`)),
    );
    if (input) child.stdin.end(input);
    else child.stdin.end();
  });
}
const ffmpeg = (args: string[], input?: Buffer) => run('ffmpeg', ['-hide_banner', '-nostdin', '-y', ...args], input);

async function pool<T>(items: T[], size: number, task: (item: T) => Promise<void>) {
  const queue = [...items];
  const failures: unknown[] = [];
  await Promise.all(
    Array.from({ length: size }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) {
        await task(item).catch((error) => {
          failures.push(error);
          console.error(String(error));
        });
      }
    }),
  );
  if (failures.length) throw new Error(`${failures.length} item(s) failed`);
}

// ---------- generate ----------

async function eleven(path: string, body: object) {
  const key = process.env.ELEVENLABS_API;
  if (!key) throw new Error('ELEVENLABS_API is not set. Copy it into .env.');
  for (let attempt = 1; ; attempt++) {
    const response = await fetch('https://api.elevenlabs.io' + path, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (response.ok) return { audio: Buffer.from(await response.arrayBuffer()), headers: response.headers };
    const detail = await response.text();
    if ((response.status === 429 || response.status >= 500) && attempt < 4) {
      console.warn(`  ${path} ${response.status}, retrying in ${attempt * 10}s`);
      await new Promise((r) => setTimeout(r, attempt * 10000));
      continue;
    }
    throw new Error(`ElevenLabs ${path} failed with ${response.status}: ${detail}`);
  }
}

async function generateSfx(effect: Sfx, variant: number) {
  if (effect.chime) return;
  const name = effect.id + (effect.variants ? `.${variant}` : '');
  const target = masters + name + '.wav';
  if (existsSync(target) && !force) return console.log(`skip ${name}`);
  console.log(`sfx ${name}`);
  if (effect.voice) {
    const { id, takes } = effect.voice;
    const text = takes[Math.max(0, variant - 1)];
    if (!text) throw new Error('Missing vocal take for ' + name);
    const { audio } = await eleven('/v1/text-to-speech/' + id + '?output_format=mp3_44100_128', {
      text,
      model_id: 'eleven_v3',
      voice_settings: { stability: 0.5 },
    });
    const working = await mkdtemp(join(masters, 'voice-'));
    try {
      const mp3 = join(working, 'take.mp3'), wave = join(working, 'take.wav');
      await writeFile(mp3, audio);
      await ffmpeg(['-i', mp3, '-ac', '1', '-ar', String(rate), wave]);
      await rename(wave, target);
    } finally {
      await rm(working, { recursive: true, force: true });
    }
    return;
  }
  const { audio } = await eleven('/v1/sound-generation?output_format=wav_48000', {
    text: effect.text,
    duration_seconds: effect.seconds,
    prompt_influence: effect.influence,
    loop: !!effect.loop,
    model_id: 'eleven_text_to_sound_v3',
  });
  await writeFile(target, audio);
}

// ---------- master ----------

async function decode(file: string, channels: number) {
  const { out } = await ffmpeg(['-i', file, '-f', 'f32le', '-ac', String(channels), '-ar', String(rate), 'pipe:1']);
  return new Float32Array(out.buffer, out.byteOffset, out.byteLength / 4);
}
async function encode(samples: Float32Array, channels: number, target: string, quality: number) {
  const pcm = Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength);
  await ffmpeg(
    ['-f', 'f32le', '-ar', String(rate), '-ac', String(channels), '-i', 'pipe:0', '-c:a', 'libmp3lame', '-q:a', String(quality), target],
    pcm,
  );
}
async function loudness(samples: Float32Array, channels: number) {
  const pcm = Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength);
  const { err } = await ffmpeg(
    // Pad so clips shorter than the 400 ms momentary window still measure; frame log needs -v verbose.
    ['-v', 'verbose', '-f', 'f32le', '-ar', String(rate), '-ac', String(channels), '-i', 'pipe:0', '-af', 'apad=pad_dur=0.4,ebur128=peak=true:framelog=verbose', '-f', 'null', '-'],
    pcm,
  );
  const momentary = [...err.matchAll(/ M:\s*(-?[\d.]+)/g)].map((m) => Number(m[1]));
  if (!momentary.length) throw new Error('ebur128 printed no momentary loudness');
  const summary = err.slice(err.lastIndexOf('Summary:'));
  return {
    integrated: Number(/I:\s+(-?[\d.]+) LUFS/.exec(summary)?.[1]),
    momentaryMax: Math.max(...momentary),
    truePeak: Number(/Peak:\s+(-?[\d.]+|-inf) dBFS/.exec(summary)?.[1]),
  };
}
const db = (x: number) => 10 ** (x / 20);
function rms(samples: Float32Array, channels: number, startFrame: number, frames: number) {
  let sum = 0;
  for (let i = startFrame * channels; i < (startFrame + frames) * channels; i++) sum += samples[i] ** 2;
  return Math.sqrt(sum / (frames * channels));
}
// A loop whose ends are loud (a ratchet click straddling the seam) is cut at its quietest moments
// near each end instead, joined with a short equal-power crossfade.
function quietLoop(samples: Float32Array, channels: number) {
  const frames = samples.length / channels;
  const win = Math.round(rate * 0.01);
  const overall = rms(samples, channels, 0, frames);
  const edge = Math.max(rms(samples, channels, 0, win), rms(samples, channels, frames - win, win));
  if (edge < overall * 1.5) return samples;
  const quietest = (from: number, to: number) => {
    let best = { frame: from, level: Infinity };
    for (let f = from; f + win < to; f += win / 2) {
      const level = rms(samples, channels, f, win);
      if (level < best.level) best = { frame: f, level };
    }
    return best.frame;
  };
  const span = Math.round(frames * 0.2);
  const start = quietest(0, span);
  const end = quietest(frames - span, frames);
  return seamless(samples.slice(start * channels, (end + win) * channels), channels, 0.01);
}
function scale(samples: Float32Array, gain: number) {
  for (let i = 0; i < samples.length; i++) samples[i] *= gain;
  return samples;
}
function frameLevel(samples: Float32Array, channels: number, frame: number) {
  let peak = 0;
  for (let c = 0; c < channels; c++) peak = Math.max(peak, Math.abs(samples[frame * channels + c]));
  return peak;
}
// Trim silence at both ends; keep a few ms of pre-roll so transients stay intact.
function trim(samples: Float32Array, channels: number, headDb = -48, tailDb = -60) {
  const frames = samples.length / channels;
  const max = Array.from({ length: frames }, (_, f) => frameLevel(samples, channels, f)).reduce((a, b) => Math.max(a, b), 0);
  let start = 0;
  while (start < frames - 1 && frameLevel(samples, channels, start) < max * db(headDb)) start++;
  let end = frames - 1;
  while (end > start && frameLevel(samples, channels, end) < max * db(tailDb)) end--;
  start = Math.max(0, start - Math.round(rate * 0.004));
  end = Math.min(frames - 1, end + Math.round(rate * 0.03));
  return samples.slice(start * channels, (end + 1) * channels);
}
// Short fade for effects that already decay; a longer one for those cut off while still sounding.
function tailFade(samples: Float32Array, channels: number) {
  const frames = samples.length / channels;
  const win = Math.round(rate * 0.05);
  let peak = 0;
  for (const v of samples) peak = Math.max(peak, Math.abs(v));
  return rms(samples, channels, frames - win, win) > peak * db(-40) ? 0.3 : 0.04;
}
function fade(samples: Float32Array, channels: number, inSec: number, outSec: number) {
  const frames = samples.length / channels;
  const fin = Math.round(inSec * rate);
  const fout = Math.min(frames, Math.round(outSec * rate));
  for (let f = 0; f < fin; f++) for (let c = 0; c < channels; c++) samples[f * channels + c] *= f / fin;
  for (let f = 0; f < fout; f++)
    for (let c = 0; c < channels; c++) samples[(frames - 1 - f) * channels + c] *= Math.sin(((f / fout) * Math.PI) / 2);
  return samples;
}
// Equal-power crossfade of the tail into the head: the result loops back on itself without a seam.
function seamless(samples: Float32Array, channels: number, seconds: number) {
  const frames = samples.length / channels;
  const overlap = Math.round(seconds * rate);
  const out = samples.slice(0, (frames - overlap) * channels);
  for (let f = 0; f < overlap; f++) {
    const t = (f + 0.5) / overlap;
    const fadeIn = Math.sin((t * Math.PI) / 2);
    const fadeOut = Math.cos((t * Math.PI) / 2);
    for (let c = 0; c < channels; c++)
      out[f * channels + c] = samples[f * channels + c] * fadeIn + samples[(frames - overlap + f) * channels + c] * fadeOut;
  }
  return out;
}
// Strongest spectral peak in the strike of a bell: its perceived pitch for tuned handbells.
function pitch(samples: Float32Array, low: number, high: number) {
  let onset = 0;
  const max = samples.reduce((a, b) => Math.max(a, Math.abs(b)), 0);
  while (Math.abs(samples[onset]) < max * 0.3) onset++;
  const start = onset + Math.round(rate * 0.06);
  const n = Math.min(samples.length - start, 16384);
  let best = { hz: 0, power: 0 };
  for (let hz = low; hz <= high; hz += 0.5) {
    let re = 0;
    let im = 0;
    const w = (2 * Math.PI * hz) / rate;
    for (let i = 0; i < n; i++) {
      const v = samples[start + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)));
      re += v * Math.cos(w * i);
      im -= v * Math.sin(w * i);
    }
    const power = re * re + im * im;
    if (power > best.power) best = { hz, power };
  }
  return best.hz;
}
function resample(samples: Float32Array, channels: number, ratio: number) {
  // Plays the bell back faster or slower, like a smaller or larger casting: pitch and decay move together.
  const frames = samples.length / channels;
  const outFrames = Math.floor(frames / ratio);
  const out = new Float32Array(outFrames * channels);
  for (let f = 0; f < outFrames; f++) {
    const x = f * ratio;
    const i = Math.floor(x);
    const t = x - i;
    for (let c = 0; c < channels; c++) {
      const a = samples[Math.min(frames - 1, i) * channels + c];
      const b = samples[Math.min(frames - 1, i + 1) * channels + c];
      out[f * channels + c] = a + (b - a) * t;
    }
  }
  return out;
}

// Target momentary-max loudness (LUFS) per group, so effects sit together at gain 1.
const targets: Record<Sfx['group'], number> = {
  ui: -26,
  foley: -23,
  tool: -20,
  mechanism: -20,
  cue: -19,
  bell: -17,
  ambience: -20,
};
const mono = new Set<Sfx['group']>(['foley', 'tool', 'mechanism', 'ui']);
const notes: Record<number, string> = { 220: 'a3', 261.63: 'c4', 329.63: 'e4', 392: 'g4', 440: 'a4', 523.25: 'c5', 659.25: 'e5' };
type Entry = {
  id: string;
  file: string;
  kind: 'loop' | 'sfx';
  group: string;
  hook: string;
  seconds: number;
  channels: number;
  loop: boolean;
  lufs: number;
  truePeak: number;
  pitchHz?: number;
  variantOf?: string;
};

async function finish(samples: Float32Array, channels: number, name: string, quality: number) {
  const file = name + '.mp3';
  await encode(samples, channels, audioDir + file, quality);
  const level = await loudness(samples, channels);
  return { file, seconds: +(samples.length / channels / rate).toFixed(3), channels, level };
}
// Gain that lands `measured` on `target` without pushing the true peak past `ceiling` dBTP.
const gainFor = (measured: number, peak: number, target: number, ceiling: number) =>
  Math.min(target - measured, ceiling - peak);

async function masterSfx(effect: Sfx): Promise<Entry[]> {
  const entries: Entry[] = [];
  const channels = mono.has(effect.group) ? 1 : 2;
  const base = {
    group: effect.group,
    hook: effect.hook,
    channels,
    loop: !!effect.loop,
    kind: effect.loop ? ('loop' as const) : ('sfx' as const),
  };
  const shipOneShot = async (samples: Float32Array, id: string, extra: Partial<Entry> = {}) => {
    const level = await loudness(samples, channels);
    scale(samples, db(gainFor(level.momentaryMax, level.truePeak, targets[effect.group], -1)));
    const done = await finish(samples, channels, id, effect.group === 'ambience' ? 3 : 4);
    entries.push({ id, ...base, file: done.file, seconds: done.seconds, lufs: done.level.momentaryMax, truePeak: done.level.truePeak, ...extra });
  };
  const struck = async (name: string) => {
    const take = trim(await decode(masters + name + '.wav', channels), channels);
    const hz = pitch(trim(await decode(masters + name + '.wav', 1), 1), 150, 1400);
    return { take, hz };
  };
  if (effect.chime) {
    const { take, hz } = await struck(effect.chime.from);
    const parts = effect.chime.notes.map(([note, at]) => ({ at: Math.round(at * rate), audio: resample(take, channels, note / hz) }));
    const length = Math.max(...parts.map((p) => p.at + p.audio.length / channels));
    const mix = new Float32Array(length * channels);
    for (const part of parts) for (let i = 0; i < part.audio.length; i++) mix[part.at * channels + i] += part.audio[i];
    await shipOneShot(fade(mix, channels, 0.002, 0.04), effect.id);
    return entries;
  }
  const takes = effect.variants ?? 0;
  for (let v = takes ? 1 : 0; v <= takes; v++) {
    const name = effect.id + (takes ? `.${v}` : '');
    if (effect.tuneTo) {
      // Tune first, then level each note, so every bell in a set strikes equally hard.
      const { take, hz } = await struck(name);
      for (const note of effect.tuneTo) {
        const id = effect.tuneTo.length > 1 ? `${effect.id}-${notes[note]}` : effect.id;
        await shipOneShot(fade(resample(take, channels, note / hz), channels, 0.002, 0.04), id, { pitchHz: note });
        console.log(`  ${id}: struck at ${hz.toFixed(1)} Hz, tuned to ${note} Hz`);
      }
      continue;
    }
    let samples = await decode(masters + name + '.wav', channels);
    if (effect.slice) samples = samples.slice(Math.round(effect.slice[0] * rate) * channels, Math.round(effect.slice[1] * rate) * channels);
    const id = takes ? `${effect.id}-${v}` : effect.id;
    const variant = takes ? { variantOf: effect.id } : {};
    if (!effect.loop) {
      samples = trim(samples, channels);
      if (effect.voice) samples = samples.subarray(0, Math.round(effect.seconds * rate) * channels);
      await shipOneShot(fade(samples, channels, 0.002, effect.group === 'ambience' ? 1 : tailFade(samples, channels)), id, variant);
      continue;
    }
    samples = quietLoop(samples, channels);
    const level = await loudness(samples, channels);
    scale(samples, db(gainFor(level.integrated, level.truePeak, effect.group === 'ambience' ? -24 : targets[effect.group] - 2, -2)));
    const done = await finish(samples, channels, id, 3);
    entries.push({ id, ...base, file: done.file, seconds: done.seconds, lufs: done.level.integrated, truePeak: done.level.truePeak, ...variant });
  }
  return entries;
}

// A page to listen to everything that shipped. <audio> elements work from file://, unlike fetch.
function audition(entries: Entry[]) {
  const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const order = ['ambience', 'bell', 'cue', 'foley', 'tool', 'mechanism', 'ui'];
  const groups = order.map((g) => [g, entries.filter((e) => e.group === g)] as const).filter(([, list]) => list.length);
  const row = (e: Entry) =>
    `<li><button data-src="${e.file}" data-loop="${e.loop}">${esc(e.id)}</button><span>${e.seconds.toFixed(1)} s${e.loop ? ' · loop' : ''}${e.pitchHz ? ' · ' + e.pitchHz + ' Hz' : ''}</span><p>${esc(e.hook)}</p></li>`;
  return `<!doctype html><meta charset="utf-8"><title>Under One Pane audio</title>
<style>
body{font:15px/1.45 system-ui,sans-serif;max-width:860px;margin:40px auto;padding:0 20px;background:#14181b;color:#d9d4c7}
h1{font:400 30px Georgia,serif;margin:0 0 4px}h2{font:400 19px Georgia,serif;margin:32px 0 8px;color:#e3b16b;text-transform:capitalize}
.lead{color:#8f9896;margin:0 0 20px}ul{list-style:none;padding:0;margin:0}
li{display:grid;grid-template-columns:200px 120px 1fr;gap:12px;align-items:baseline;padding:7px 0;border-top:1px solid #262c30}
p{margin:0;color:#8f9896;font-size:13px}span{color:#8f9896;font-size:13px;font-variant-numeric:tabular-nums}
button{font:inherit;text-align:left;background:none;border:0;color:#9fd3c7;cursor:pointer;padding:0}button:hover{color:#fff}
button.on{color:#e3b16b}button.on::before{content:'■ '}#stop{position:fixed;right:20px;top:20px;border:1px solid #3a4246;border-radius:6px;padding:6px 12px}
</style>
<h1>Under One Pane audio</h1><p class="lead">Click to play, click again to stop. Loops repeat until stopped. Levels are as mastered: play them at gain 1 to hear the intended balance.</p>
<button id="stop">Stop all</button>
${groups.map(([g, list]) => `<h2>${g}</h2><ul>${list.map(row).join('')}</ul>`).join('\n')}
<script>
const playing=new Map();
function stop(b){const a=playing.get(b);if(a){a.pause();playing.delete(b);b.classList.remove('on')}}
document.querySelectorAll('button[data-src]').forEach(b=>b.addEventListener('click',()=>{
  if(playing.has(b))return stop(b);
  const a=new Audio(b.dataset.src);a.loop=b.dataset.loop==='true';a.onended=()=>stop(b);
  playing.set(b,a);b.classList.add('on');a.play().catch(e=>{stop(b);console.error(e)});
}));
document.getElementById('stop').addEventListener('click',()=>[...playing.keys()].forEach(stop));
</script>
`;
}

await mkdir(masters, { recursive: true });
if (command === 'generate') {
  const jobs: (() => Promise<void>)[] = [];
  for (const effect of brief.sfx)
    if (wanted(effect.id))
      for (let v = effect.variants ? 1 : 0; v <= (effect.variants ?? 0); v++) jobs.push(() => generateSfx(effect, v));
  await pool(jobs, 3, (job) => job()); // The account allows 4 concurrent requests.
} else if (command === 'master') {
  const manifestPath = audioDir + 'manifest.json';
  const previous: Entry[] = existsSync(manifestPath) ? JSON.parse(await readFile(manifestPath, 'utf8')).entries : [];
  const entries: Entry[] = [];
  await pool(brief.sfx.filter((e) => wanted(e.id)), 4, async (effect) => {
    entries.push(...(await masterSfx(effect)));
    console.log(`mastered ${effect.id}`);
  });
  const fresh = new Set(entries.map((e) => (e.variantOf ?? e.id).replace(/-(a3|c4|e4|g4|a4|c5)$/, '')));
  const kept = previous.filter((e) => !fresh.has((e.variantOf ?? e.id).replace(/-(a3|c4|e4|g4|a4|c5)$/, '')));
  const all = [...kept, ...entries].sort((a, b) => a.id.localeCompare(b.id));
  const shipped = new Set(all.map((e) => e.file));
  for (const file of await readdir(audioDir)) if (file.endsWith('.mp3') && !shipped.has(file)) await rm(audioDir + file);
  await writeFile(manifestPath, JSON.stringify({ sampleRate: rate, entries: all }, null, 2) + '\n');
  await writeFile(audioDir + 'audition.html', audition(all));
  console.log(`manifest: ${all.length} entries`);
} else {
  throw new Error(`Unknown command ${command}. Use generate or master.`);
}
