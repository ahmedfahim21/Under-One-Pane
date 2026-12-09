import type { Control } from '../../core/player.ts';
import type { District } from '../rooftops/work-orders.ts';
import { newCarillon, notation, playBar, score } from '../shutter/carillon.ts';
import { dive, intakes, newDive } from './diving-bell.ts';
import { fly, genotype, newPollinator, species, specimens } from './pollinator.ts';
import { driveGrid, gridComplete, lines, newGrid, otherEnd, sidings } from './rail-grid.ts';

export const fieldworkNames = {
  bridge: 'The moth atlas',
  cart: 'Copper under the cobbles',
  shutter: 'The drowned palm house',
};
export const newFieldwork = () => ({
  moth: newPollinator(),
  rail: newGrid(),
  dive: newDive(),
  music: newCarillon(),
});
export type Fieldwork = ReturnType<typeof newFieldwork>;
export function fieldStep(f: Fieldwork, c: District, a: Control, b: Control, dt: number) {
  if (c === 'bridge') {
    const save = fly(f.moth, a, b, dt);
    return { save, done: f.moth.page === specimens.length };
  }
  if (c === 'cart') {
    const save = driveGrid(f.rail, a, b, dt);
    return { save, done: gridComplete(f.rail) };
  }
  if (f.music.active) {
    const save = playBar(f.music, a, b, dt);
    return { save, done: f.music.bar === score.length };
  }
  const save = dive(f.dive, a, b, dt);
  if (f.dive.done === 511 && Math.hypot(f.dive.x, f.dive.y) < 3 && f.dive.depth < 3 && a.action && b.action) {
    f.music.active = true;
    f.music.held = [true, true];
    return { save: true, done: false };
  }
  return { save, done: false };
}
export function fieldHints(f: Fieldwork, c: District): [string, string, string] {
  if (c === 'bridge') {
    const s = f.moth;
    return [
      'Cross the flowers to match the album · ' + (s.page + 1) + ' / ' + specimens.length,
      'Steer with WASD / stick. Tap F / X to take pollen while Nell holds the perch.',
      'Hold K / X to fly. Release and hold L / A to perch. ' +
        (s.perched >= 0 ? species[s.perched].name : s.note),
    ];
  }
  if (c === 'cart') {
    const s = f.rail,
      completed = lines.filter((_, i) => s.lit & (1 << i)).length;
    return [
      completed === lines.length
        ? 'Return to substation A'
        : completed + ' / ' + lines.length + ' copper rails live',
      s.edge < 0
        ? 'Select a line with A / D. Point to ' +
          String.fromCharCode(65 + otherEnd(sidings(s.node)[s.choice], s.node)) +
          ' · hold F / X to throw.'
        : s.spliced
          ? 'Hold G / A to read the route chart.'
          : 'Seat the shoe ' + (s.edge % 2 ? 'right' : 'left') + ' with A / D and F / X at the joint.',
      s.edge < 0
        ? 'Hold K / X to depart. Hold L / A for the chart.'
        : s.spliced
          ? 'Hold K / X to drive into the junction.'
          : s.tripped
            ? 'Release K / X to reset the safety dogs.'
            : 'Release K / X before the stripe to brake.',
    ];
  }
  if (f.music.active)
    return [
      'Ring the all-clear · bar ' + Math.min(f.music.bar + 1, score.length) + ' / ' + score.length,
      'Tap F / X on your arrows. Hold left or right to choose a side bell. Release the stick for the diamond.',
      'Tap K / X for your line. Dots are rests. A missed note repeats the current bar.',
    ];
  const s = f.dive,
    completed = intakes.filter((_, i) => s.done & (1 << i)).length;
  return [
    completed === 9
      ? 'Surface together at the central well.'
      : 'Clear the flooded intakes · ' + completed + ' / 9',
    'Swim with WASD / stick. Hold F / X at a lit intake. ' +
      (s.grip >= 0
        ? s.note
        : completed === 9
          ? 'Return to the central well.'
          : 'Follow the bearing to a lit intake.'),
    'Move the bell. Hold K / X for air or tension. Hold L / A for the chart.',
  ];
}
export function fieldReading(f: Fieldwork, c: District) {
  if (c === 'bridge')
    return 'Pollen   ' + genotype(f.moth.pollen) + '     Album   ' + genotype(specimens[f.moth.page] || 0);
  if (c === 'cart')
    return (
      'Signal box ' + String.fromCharCode(65 + f.rail.node) + '   ·   ' + f.rail.speed.toFixed(1) + ' m/s'
    );
  if (f.music.active) return 'Ivo    ' + notation(f.music, 0) + '     Nell    ' + notation(f.music, 1);
  return 'Bell   ' + Math.round(f.dive.depth) + ' m     Diver   ' + Math.round(f.dive.y) + ' m';
}
