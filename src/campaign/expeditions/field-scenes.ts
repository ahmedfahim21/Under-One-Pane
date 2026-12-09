import type { Chapter } from '../types.ts';

type Point = [number, number, number];
type Take = { seconds: number; from: Point; to: Point; aim: Point; line: string; sound?: string };
// World-space marks belong to the actual substation, surface well and six bell hangers.
export const sequences = {
  drawers: [
    {
      seconds: 5.8,
      from: [3.7, 2.42, 2.1],
      to: [4, 2.28, 1.55],
      aim: [3.62, 2.02, 0.14],
      line: 'Ivo   ·   The bottom drawer is wet. The ink’s coming off on my hand.',
      sound: 'mech-drawer',
    },
    {
      seconds: 6.5,
      from: [-1.3, 3.18, 6.5],
      to: [-0.8, 2.6, 5.9],
      aim: [-1, 1.73, 0],
      line: 'Nell   ·   Leave it shut. If we pull the whole drawer out, we keep the names.',
    },
  ],
  lamplight: [
    {
      seconds: 5.8,
      from: [-19, 5.1, -7.6],
      to: [-21.2, 3.15, -8.5],
      aim: [-24, 1.55, -12],
      line: 'Nell   ·   See the dust on the sorrel? It sticks to the moth’s feet.',
    },
    {
      seconds: 5.0,
      from: [3.4, 3.3, 5.4],
      to: [2.45, 2.8, 4.55],
      aim: [0, 1.65, 0],
      line: 'Ivo   ·   Six empty spaces in her book. One for each cutting.',
    },
    {
      seconds: 5.4,
      from: [-3.1, 2.5, 4.6],
      to: [-2.45, 2.26, 3.8],
      aim: [0, 1.68, 0],
      line: 'Nell   ·   You pick the flower. Tell me when to fold the wings.',
    },
  ],
  dispatch: [
    {
      seconds: 5.4,
      from: [-2.6, 2.5, 3.9],
      to: [-1.75, 2.04, 3.15],
      aim: [0, 1.02, 0],
      line: 'Ivo   ·   That’s the last page. Look what she put inside the cover.',
      sound: 'mech-drawer',
    },
    {
      seconds: 4.6,
      from: [4.45, 2.5, 3.5],
      to: [4.6, 2.23, 2.95],
      aim: [5.6, 1.2, 1.09],
      line: 'Nell   ·   A return address. She meant them to go home.',
    },
    {
      seconds: 5.8,
      from: [7.8, 3.2, 5.7],
      to: [9.4, 3.3, 6.45],
      aim: [6.3, 1.03, 1.05],
      line: 'Ivo   ·   Then give me a push. We can still catch the last wagon.',
      sound: 'mech-couple',
    },
  ],

  inspection: [
    {
      seconds: 3.5,
      from: [-49, 15, -7],
      to: [-43, 10, -10],
      aim: [-30, 0.4, -22],
      line: 'Nell   ·   All the signals went out together.',
    },
    {
      seconds: 4.0,
      from: [-29, 2.9, -18.5],
      to: [-30, 2.15, -19.3],
      aim: [-32, 1, -22],
      line: 'Ivo   ·   The copper shoe is still on the tram.',
      sound: 'mech-lever',
    },
    {
      seconds: 5.4,
      from: [-32.8, 4.4, -17],
      to: [-33.6, 5.6, -16],
      aim: [-23, 0, -23],
      line: 'Nell   ·   You set the points. I’ll bring us up to the break.',
    },
  ],
  current: [
    {
      seconds: 3.1,
      from: [-28, 2.3, -19],
      to: [-29.4, 1.9, -19.7],
      aim: [-32, 1, -22],
      line: 'Ivo   ·   That’s the last contact.',
      sound: 'elec-splice',
    },
    {
      seconds: 4.8,
      from: [-43, 10, -5],
      to: [-49, 22, 8],
      aim: [-22, 1, -18],
      line: 'Nell   ·   Look past the yard. The lamps are coming back.',
      sound: 'elec-lamp-on',
    },
  ],
  soundings: [
    {
      seconds: 3.6,
      from: [-7, 2.4, 8],
      to: [-3.4, 1.4, 6.4],
      aim: [0, 0, 0],
      line: 'Ivo   ·   How much hose have I got?',
      sound: 'mech-chain',
    },
    {
      seconds: 5.0,
      from: [2.1, -0.9, 4.2],
      to: [1.6, -1.2, 3.6],
      aim: [0, -0.95, 0.65],
      line: 'Nell   ·   Seven metres. Give it two pulls if you need air.',
    },
    {
      seconds: 3.5,
      from: [1.4, -3, 9],
      to: [5, -7.8, 14],
      aim: [10, -13, -0.7],
      line: 'Ivo   ·   I can see the first lamp.',
      sound: 'air-bubbles',
    },
  ],
  belfry: [
    {
      seconds: 5.4,
      from: [-8.4, 2.8, 4.6],
      to: [-6.6, 3.5, 3.7],
      aim: [-4.5, 3.8, -0.4],
      line: 'Nell   ·   When I was little, I thought one person played all six.',
    },
    {
      seconds: 4.6,
      from: [7, 2.7, 4.5],
      to: [2.1, 3.7, 10.5],
      aim: [1.4, 2.55, 0],
      line: 'Ivo   ·   Take the high three. I know the low part.',
    },
  ],
  aftersong: [
    {
      seconds: 3.8,
      from: [6.7, 3.8, 2.8],
      to: [4.8, 3.5, 4.9],
      aim: [4.5, 3.5, -0.4],
      line: 'Nell   ·   Listen. Someone down the street is answering.',
    },
    {
      seconds: 5.2,
      from: [-0.3, 3.36, -2.5],
      to: [1.06, 3.34, -5.35],
      aim: [2.18, 3.22, -9.03],
      line: 'Ivo   ·   Come on. We still owe Mrs. Sen a row of beans.',
    },
  ],
} satisfies Record<string, Take[]>;
export type FieldScene = keyof typeof sequences;
export type JourneyFilm = 'launch' | 'arrival' | 'drawers' | 'inspection' | 'soundings' | 'belfry' | 'lamplight';
export function fieldScene(film: JourneyFilm, chapter: Chapter): FieldScene | undefined {
  if (chapter === 'bridge' && film === 'arrival') return 'dispatch';
  if (film === 'arrival')
    return chapter === 'cart' ? 'current' : chapter === 'shutter' ? 'aftersong' : undefined;
  return film === 'launch' ? undefined : film;
}
export function fieldDuration(id: FieldScene) {
  return sequences[id].reduce((total, shot) => total + shot.seconds, 0);
}
export function fieldTake(id: FieldScene, time: number): { shot: Take; index: number; t: number } {
  let elapsed = Math.max(0, time);
  const shots = sequences[id];
  for (let index = 0; index < shots.length; index++) {
    const shot = shots[index];
    if (elapsed < shot.seconds || index === shots.length - 1)
      return { shot, index, t: Math.min(1, elapsed / shot.seconds) };
    elapsed -= shot.seconds;
  }
  throw Error('Empty sequence ' + id);
}

const answer = [
  { at: 0.12, id: 'bell-low-c4', side: 0, gain: 0.52 },
  { at: 1.62, id: 'bell-high-g4', side: 1, gain: 0.23 },
  { at: 2.31, id: 'bell-high-a4', side: 1, gain: 0.22 },
  { at: 3.1, id: 'bell-low-c4', side: 1, gain: 0.19 },
  { at: 4.62, id: 'bell-high-g4', side: 1, gain: 0.25 },
  { at: 5.34, id: 'bell-high-a4', side: 1, gain: 0.23 },
];
export function answeringBell(time: number) {
  return answer.slice(1).reduce((swing, cue) => {
    const age = time - cue.at;
    return age < 0 ? swing : swing + Math.sin(10 * age) * Math.exp(-age * 2.8) * 0.38;
  }, 0);
}
export function filmSounds() {
  let previous: FieldScene | undefined,
    clock = -1;
  return (scene?: FieldScene, time = 0) => {
    const from = previous === scene && time >= clock ? clock : -0.001;
    previous = scene;
    clock = time;
    if (!scene) return [];
    let start = 0;
    const cues: { at: number; id: string; side: number; gain: number }[] = [];
    for (const shot of sequences[scene] as Take[]) {
      if (shot.sound) cues.push({ at: start, id: shot.sound, side: -1, gain: 0.75 });
      start += shot.seconds;
    }
    if (scene === 'aftersong') cues.push(...answer);
    return cues.filter((cue) => cue.at > from && cue.at <= time && time - cue.at < 0.42);
  };
}
