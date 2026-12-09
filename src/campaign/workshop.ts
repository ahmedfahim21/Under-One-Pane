import { clamp } from '../core/math.ts';
import type { Control } from '../core/player.ts';
import { grow } from './bridge/archive.ts';
import { pack, winnow } from './bridge/seed-house.ts';
import { descend } from './freight/incline.ts';
import { load } from './freight/loading-dock.ts';
import { expeditionActive, stageCount, stepDistrict } from './rooftops/traversal.ts';
import { seal } from './shutter/glazing.ts';
import { pump } from './shutter/rain-engine.ts';
import type { Passage } from './workshop-state.ts';
export function stepPassage(s: Passage, a: Control, b: Control, delta: number) {
  if (s.won) return;
  const dt = clamp(delta, 0, 0.05),
    edge = a.action && !s.previous;
  s.time += dt;
  s.previous = a.action;
  if (expeditionActive(s.district, s.finale)) {
    const prior = s.district.saved,
      errors = s.district.errors;
    stepDistrict(s.district, s.chapter, a, b, dt);
    if (s.district.saved !== prior) s.events++;
    if (s.district.errors !== errors) s.faults++;
    s.won = s.district.stage === stageCount && s.district.workshopComplete;
    return;
  }
  if (s.finale) {
    let result;
    if (s.chapter === 'bridge' && s.sorting.round < 3) {
      result = winnow(s.sorting, a, b, edge, dt);
      if (result === 'complete') result = 'saved';
    } else if (s.chapter === 'bridge') result = pack(s.packing, a, b, edge, dt);
    else if (s.chapter === 'cart') result = descend(s.run, a, b, dt);
    else result = seal(s.glass, a, b, dt);
    if (result === 'retry') {
      s.faults++;
      s.notice =
        s.chapter === 'cart'
          ? 'Safety dogs caught the wagon. Lean against the bend and feather the brake.'
          : 'The screens caught the spill. Adjust the feed and pulse the air.';
    }
    if (result === 'saved' || result === 'complete') {
      s.events++;
      s.notice = '';
    }
    if (result === 'complete') {
      s.district.workshopComplete = true;
      s.won = s.district.stage === stageCount;
    }
    return;
  }
  if (s.chapter === 'bridge') grow(s, a, b, dt);
  else if (s.chapter === 'cart') load(s, a, b, edge, dt);
  else pump(s, a, b, edge, dt);
}
