import { get } from './elements.ts';

// A short glow over the whole frame that confirms what the speakers just said.
const washes = {
  grow: 'success',
  hold: 'success',
  checkpoint: 'success',
  secure: 'success',
  retry: 'fault',
  finish: 'finish',
} as const;

export function pulse(cue: keyof typeof washes) {
  const el = get('pulse');
  delete el.dataset.cue;
  void el.offsetWidth;
  el.dataset.cue = washes[cue];
}
