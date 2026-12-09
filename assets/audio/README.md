# Under One Pane audio

All sound effects are generated with ElevenLabs from `brief.json`, then mastered by `scripts/audio.ts`. Open `audition.html` in a browser to listen to every shipped file at its mastered level.

## Status

- 63 mastered MP3s, about 4 MB, listed in `manifest.json`.
- The game has no score. The storm, the machinery and the carillon carry the sound.

## Run

`.env` holds `ELEVENLABS_API` (copied from Tripo Arena, gitignored). Requires `ffmpeg` on PATH.

```sh
node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/audio.ts generate [id ...] [--force]
node --experimental-strip-types --disable-warning=ExperimentalWarning scripts/audio.ts master [id ...]
```

- `generate` writes lossless takes to `assets/audio/masters/` (gitignored). Existing takes are skipped unless `--force` is passed.
- `master` trims, tunes the bells, levels every file, makes the loops seamless, writes `<id>.mp3`, and rewrites `manifest.json` and `audition.html`. With ids, it re-masters only those entries and keeps the others.

## Direction

- Effects are close-mic'd foley of the world's materials: wet slate, timber, cast iron, copper, glass and soil.
- `bell-low-*` and `bell-high-*` come from one tubular chime each. They are retuned to the exact pitches `bell()` already uses, A3 C4 E4 and G4 A4 C5, and measure within 0.3 Hz. `cue-checkpoint` is the treble chime rising from A4 to E5, and `cue-finish` is the bass chime rolling C4–E4–G4–C5, so every pitched sound in the game is one instrument.

## Levels

Every file is leveled to play at gain 1 against the others.

| Kind | Level |
| --- | --- |
| Ambience loops | -24 LUFS integrated |
| Bells | -17 LUFS momentary max |
| Cues | -19 |
| Tools and mechanisms | -20 |
| Foley | -23 |
| UI | -26 |

## Wiring notes for `src/audio/feedback.ts`

Each manifest entry gives `file`, `kind` (`loop` or `sfx`), `loop`, `seconds`, `channels` and a `hook` that names the game event it belongs to. Variants share `variantOf`: pick one at random each time, and avoid repeating the last one.

- **Replace the synth cues.** Map `play(cue)` to `cue-grow`, `cue-hold`, `cue-secure`, `cue-retry` and `cue-checkpoint`. Map `finish` to `cue-finish`. Map `bell(side, key)` to `bell-low-{a3,c4,e4}` and `bell-high-{g4,a4,c5}`.
- **Ambience.** Replace the noise buffer with `amb-storm` plus `amb-wind`, driving the existing `wind` gain. Crossfade to `amb-sheltered` over about 2 s when `shutter.secured` is set. Replace the carriage noise with `amb-rail-roll`, scaling its `playbackRate` (about 0.6 to 1.4) and gain with speed. Use `amb-night-garden` and `amb-underwater` for the moth and diving-bell expeditions. Every 25 to 60 s while the storm is open, play a random `thunder-distant-*`.
- **Loops.** Play loops with `AudioBufferSourceNode.loop = true` on the decoded buffer. The files are sample-seamless, and Chromium decodes them with no MP3 padding (checked: exact durations, no leading silence). Safari is not checked.
- **Pause.** On pause, lowpass the mix to about 600 Hz instead of cutting it to silence.
- **Bundling.** `scripts/build.mjs` embeds assets as base64 `<script type="application/octet-stream">` tags. Audio can go in the same way and be decoded with `decodeAudioData`.
