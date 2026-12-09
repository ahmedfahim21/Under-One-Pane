import * as T from 'three';

// One punch-in shared by every gameplay camera: the rooftop split, the roofs and rooms between
// chapters, the machine rooms and the fourth-floor landing. Each camera multiplies its own base
// field of view by `lens.scale`, so whichever scene is on screen answers the cue.
export const lens = { scale: 1 };
export const kicked = (base: number) => base * lens.scale;

// Punch over time since a cue: eases in over 0.14 s, then settles. 0 before the cue and long after it.
export const punch = (age: number) =>
  age < 0 ? 0 : age < 0.14 ? T.MathUtils.smoothstep(age, 0, 0.14) : Math.exp(-(age - 0.14) * 3.2);
