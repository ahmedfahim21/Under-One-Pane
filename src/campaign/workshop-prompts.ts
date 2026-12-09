import { archiveRoute, reelWind, nextArchiveMark, vineTip } from './bridge/archive.ts';
import { loadingStop } from './freight/loading-dock.ts';
import { districtHints, expeditionActive } from './rooftops/traversal.ts';
import type { Passage } from './workshop-state.ts';
export const routes = {
  bridge: {
    title: 'The archive drawer',
    intro:
      'Nell   ·   The espalier backs onto the seed house. Take the high walk. I can turn the runners from here.',
    outro: 'Ivo   ·   Got it. Her envelopes are all here.',
  },
  cart: {
    title: 'The freight scale',
    intro: 'Ivo   ·   Every signal on the cutting is dark. Someone has to get to the cable house.',
    outro: 'Nell   ·   Last load, all seated. Let’s get them under glass.',
  },
  shutter: {
    title: 'The rain engine',
    intro: 'Nell   ·   That held the frame. Listen underneath us. The palm house is filling up.',
    outro: 'Ivo   ·   Hear that? Just the rain on the outside.',
  },
};
export function prompts(s: Passage): [string, string, string] {
  if (expeditionActive(s.district, s.finale)) return districtHints(s.district, s.chapter);
  if (s.finale) {
    if (s.chapter === 'bridge' && s.sorting.round === 3)
      return [
        'Pack the four seed sieves on the right-hand rack · ' + s.packing.racks[2].length + ' of 4',
        s.packing.note ||
          'Move sideways. Tap F / X to pick or place the top sieve. Only smaller sieves fit on larger ones.',
        'Set fork height with up / down. Hold K / X at the top rim to lock it. Lift above the rail before moving.',
      ];
    if (s.chapter === 'bridge')
      return [
        'Winnow the archive · ' + s.sorting.round + ' of 3 samples clean',
        'Slide the hopper with A / D. Tap F / X to drop. Land the dark seed in the middle bin.',
        (s.notice ? s.notice + ' ' : '') +
          'Pulse K / X. ' +
          (s.sorting.round === 1
            ? 'Steer LEFT to blow the husk into the left basket.'
            : 'Blow the pale husk into the right basket.'),
      ];
    if (s.chapter === 'cart')
      return [
        'The gravity incline · ' + s.run.distance.toFixed(0) + ' m · dock at 75–81 m',
        (s.run.stopped
          ? 'Tap G / A to tie up.'
          : s.run.distance >= 74
            ? 'Dock ahead. Call the stop.'
            : Math.sin(s.run.distance * 0.115) > 0.24
              ? 'Lean LEFT into the bend.'
              : Math.sin(s.run.distance * 0.115) < -0.24
                ? 'Lean RIGHT into the bend.'
                : 'Center the load on the straight.') + ' A / D shifts weight · F / X cools the shoe.',
        'Hold K / X to brake. Release to roll. Heat ' +
          Math.round(s.run.heat * 100) +
          '% · speed ' +
          s.run.speed.toFixed(1),
      ];
    return [
      'Seal the storm panes · ' + Math.min(3, s.glass.pane + 1) + ' of 3',
      'A / D moves the nozzle sideways. Hold F / X to feed resin at the amber bead.',
      'Up / down sets nozzle height. Hold K / X to cure the seam as Ivo lays it.',
    ];
  }
  if (s.chapter === 'bridge') {
    const tip = vineTip(s);
    const title = 'Drawer ' + Math.min(4, s.checkpoint + 1) + ' of 4';
    if (s.hooked) {
      const wind = reelWind(s);
      return [
        title + ' hooked · bring it back to Ivo',
        s.notice ? 'The drawer is touching a drum. Let Nell adjust, then hold G / A to reel.' : 'Hold G / A to reel the drawer back along the vine.',
        wind < 0 ? 'Hold K / X and steer up to lift the drawer over the low drum.' :
          wind > 0 ? 'Hold K / X and steer down to pass beneath the high drum.' :
            'Ease off the fan. Ivo can reel while the drawer is clear.',
      ];
    }
    const mark = nextArchiveMark(s.checkpoint, tip.x);
    const name = mark === 0 ? 'first' : 'second';
    const side = archiveRoute(s.checkpoint)[mark].y > 2 ? 'above' : 'below';
    return [
      title + ' · grow the vine into the brass drawer handle',
      s.notice ? 'Hold G / A to rewind to a clear spot. Let Nell aim before growing again.' :
        'Hold F / X to grow along the gold dots. Release to let Nell turn.',
      mark === 2 ? 'Hold K / X and steer the tip into the ring on the drawer.' :
        'Hold K / X and steer up or down. Pass ' + side + ' the ' + name + ' drum through the gold ring.',
    ];
  }
  if (s.chapter === 'cart' && s.loaded === 3)
    return [
      'Dispatch the loaded wagon to the ' + (s.checkpoint % 2 === 0 ? 'left' : 'right') + ' siding',
      'Tap F / X to hand off the trays once Nell has stopped.',
      'Roll to the lit stop and hold K / X to set the brake.',
    ];
  if (s.chapter === 'cart')
    return [
      'Consignment ' + (s.checkpoint + 1) + ' of 3 · ' + s.loaded + ' of 3 trays secured',
      s.held
        ? s.notice || 'Line up with the brass berth. Lower the crate, then tap F / X to release.'
        : s.notice || 'Move the hoist with WASD / stick. Lower the hook to the marked crate and tap F / X.',
      Math.abs(s.cart - loadingStop(s)) > 0.32
        ? 'Drive ' +
          (s.cart < loadingStop(s) ? 'right' : 'left') +
          ' to the lit floor stripe, then hold the brake.'
        : s.braking
          ? 'Brake held. Call the drop when the crate is just above the bed.'
          : 'Hold K / X to brake at the lit stripe.',
    ];
  const full = Math.min(s.left, s.right) >= 0.81,
    level = Math.abs(s.left - s.right) < 0.085;
  return [
    s.latched
      ? 'The latch has caught.'
      : full && level
        ? 'Let the pipe drain, then seat the latch.'
        : 'Sash ' +
          (s.checkpoint + 1) +
          ' of 3 · ' +
          Math.round(s.left * 100) +
          '% left / ' +
          Math.round(s.right * 100) +
          '% right',
    s.latched
      ? 'Watch the sash settle'
      : full && level
        ? 'Release F / X, then tap F / X when the gauge falls below 19%.'
        : s.notice || 'Aim the valve left or right. Hold F / X to feed that tank.',
    'Pressure ' +
      Math.round(s.pressure * 100) +
      '% · ' +
      (full && level ? 'release K / X to bleed the line' : 'pulse K / X · keep the needle below red'),
  ];
}
