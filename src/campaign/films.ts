import type { Chapter } from './types.ts';

type Position = [number, number, number];
type Shot = { duration: number; from: Position; to: Position; subject: Position; line: string };
export type Reel = Chapter | 'dawn' | 'closing';
export const reels: Record<Reel, Shot[]> = {
  bridge: [
    {
      duration: 4.6,
      from: [-8, 4.7, 6.2],
      to: [-5.5, 2.6, 4.3],
      subject: [0, 0.15, 0],
      line: 'Nell   ·   Ivo. Take your hand off that rail.',
    },
    {
      duration: 3.9,
      // Over Ivo's shoulder at the broken edge, across the gap to the far roof and its door.
      from: [-3.35, 1.6, 2.55],
      to: [-2.85, 1.38, 2.1],
      subject: [3.6, 0.55, -0.35],
      line: 'Ivo   ·   The drawer is still over there.',
    },
    {
      duration: 4.2,
      from: [-3.5, 1.28, 1.9],
      to: [-3.85, 1.16, 1.65],
      subject: [-5.3, 0.78, -0.6],
      line: 'Nell   ·   Then plant something I can hold.',
    },
  ],
  cart: [
    {
      duration: 5.1,
      from: [-7.56, 1.51, 0.98],
      to: [-7.05, 1.28, 0.88],
      subject: [-6.47, 0.94, 0.13],
      line: 'Ivo   ·   Twenty-three. She folded these out of her electricity bills.',
    },
    {
      duration: 5.8,
      from: [-1.49, 1.01, 0.83],
      to: [-1.79, 0.79, 0.45],
      subject: [-2.56, 0.38, -1.35],
      line: 'Nell   ·   Listen to the points. That wagon has no brake on this side.',
    },
    {
      duration: 5.4,
      from: [-3.52, 1.65, 3.52],
      to: [-4.02, 1.75, 3.17],
      subject: [-5.68, 0.76, 0.07],
      line: 'Ivo   ·   Take the running board. I’ll meet you at the last switch.',
    },
  ],
  shutter: [
    {
      duration: 4.2,
      from: [2.8, 2.32, 0.62],
      to: [2.35, 2.02, 0.23],
      subject: [1.57, 2.11, -1.27],
      line: 'Nell   ·   There. Hear it lift when the wind turns?',
    },
    {
      duration: 4.2,
      from: [2.56, 2.23, 0.26],
      to: [2.14, 1.97, -0.06],
      subject: [1.63, 1.72, -0.96],
      line: 'Ivo   ·   That drip goes straight into the seed trays.',
    },
    {
      duration: 5.4,
      from: [-2.53, 1.64, 3.31],
      to: [-3.12, 1.34, 2.93],
      subject: [-4.53, 0.81, 0.61],
      line: 'Nell   ·   I’ll take the weight. Get to the catch, then call down.',
    },
  ],
  dawn: [
    {
      duration: 4.1,
      from: [4.72, 0.66, 0.29],
      to: [4.77, 0.62, 0.24],
      subject: [5, 0.411, 0.115],
      line: 'Ivo   ·   There. Back on her sill.',
    },
    {
      duration: 4.6,
      from: [6.73, 1.02, 0.57],
      to: [6.42, 0.84, 0.43],
      subject: [5.15, 0.59, 0.06],
      line: 'Ivo   ·   Runner beans. Fourth-floor landing. Mrs. Sen.',
    },
    {
      duration: 5.8,
      from: [4.05, 1.3, 2.6],
      to: [1.1, 3.0, 5.3],
      subject: [4.95, 0.72, 0],
      line: 'Nell   ·   Leave the label in. She’ll want to plant the next row herself.',
    },
  ],
  // Back in the shelter at first light. No dialogue: the credits roll over the long pull-back.
  closing: [
    {
      // Side on, so the two face each other across the beans.
      duration: 6,
      from: [7.9, 1.2, 1.1],
      to: [7.45, 1.1, 0.75],
      subject: [5.0, 0.8, 0],
      line: '',
    },
    {
      // A slow pull back and up; the gardeners hold the right of the frame while the credits rise on the left.
      duration: 24,
      from: [7.2, 1.35, 1.6],
      to: [2.6, 3.1, 6.4],
      subject: [3.6, 0.9, 0.2],
      line: '',
    },
  ],
};
// The dawn film hands straight on to the closing film; every other film ends in play.
export const followingReel = (reel: Reel): Reel | null => (reel === 'dawn' ? 'closing' : null);
export function filmDuration(reel: Reel) {
  return reels[reel].reduce((v, s) => v + s.duration, 0);
}
