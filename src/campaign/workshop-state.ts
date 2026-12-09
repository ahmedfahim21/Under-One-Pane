import { root } from './bridge/archive.ts';
import { packingBench, separator } from './bridge/seed-house.ts';
import { descent } from './freight/incline.ts';
import { newDistrict } from './rooftops/traversal.ts';
import { glazing } from './shutter/glazing.ts';
import type { Chapter } from './types.ts';
function create(chapter: Chapter) {
  const common = {
    district: newDistrict(),
    time: 0,
    won: false,
    finale: false,
    previous: false,
    notice: '',
    faults: 0,
    events: 0,
    checkpoint: 0,
  };
  if (chapter === 'bridge')
    return {
      ...common,
      chapter,
      sorting: separator(),
      packing: packingBench(),
      points: [{ ...root }],
      length: 0,
      angle: 0,
      hooked: false,
      wind: 0,
      drawerLift: 0,
    };
  if (chapter === 'cart')
    return {
      ...common,
      chapter,
      run: descent(),
      trolley: -3.25,
      height: 3.6,
      cart: 3.7,
      velocity: 0,
      swing: 0,
      swingV: 0,
      held: false,
      loaded: 0,
      drop: 0,
      dropX: 0,
      dropY: 0,
      braking: false,
    };
  return {
    ...common,
    chapter,
    glass: glazing(),
    pressure: 0,
    valve: 0,
    left: 0,
    right: 0,
    latched: false,
    closing: 0,
    pumping: false,
    flow: 0,
    vent: 0,
  };
}
export type Passage = ReturnType<typeof create>;
export const newPassage = create;
