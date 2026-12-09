import bank from '../../assets/audio/manifest.json' with { type: 'json' };
import type { Passage } from './workshop-state.ts';
import type { Chapter } from './types.ts';
const lines: Record<Chapter, readonly string[]> = {
  bridge: [
    'Ivo · See the copper wire? Mrs. Sen ran it from her landing to the pear tree.',
    'Nell · She trained this espalier by hand. Look at the buds before you cut.',
    'Nell · The drawers are free. Take the spring shoots up to the glass.',
    'Ivo · I can move the light. Which bud is alive on your side?',
    'Ivo · Keep the sieves dry. I can see daylight through the nets.',
    'Nell · One passenger. And do remember what a finch eats.',
    'Ivo · There. Under the eaves. One of the silk moths is still moving.',
    'Nell · She kept a page for every cross. I’ll fly. You take the pollen.',
  ],
  cart: [
    'Nell · The lamps used to change all down the cutting when a wagon came through.',
    'Ivo · Your waybill has the address. Call it to me before the wheels hit the fork.',
    'Ivo · The freight is aboard. That gantry is still moving under its own weight.',
    'Nell · The old cage still runs. Tell me when your boots are level with the shelf.',
    'Nell · We made the dock. Now we need the catch at the top of that stair.',
    'Ivo · The draw eye has split at the seam. I’ll keep it cherry-red for you.',
    'Nell · No lamps on the far viaduct either. The fault must run under the street.',
    'Ivo · The tram can close the circuit. Call the branches you’ve already lit.',
  ],
  shutter: [
    'Nell · There are watermarks above the gutters. This happened before.',
    'Ivo · She marked each pipe with a plant. The pears always did like the spring water.',
    'Nell · The sashes are holding. Hear the little bells knock together?',
    'Ivo · One bell rang twice in a storm. That felt on your side is how they hushed it.',
    'Ivo · There’s a second roof below the ice. Don’t stay on the cracked panes.',
    'Nell · Look for my light in the engraving. The clear glass won’t take your weight.',
    'Nell · That lantern looks straight down the old diving well.',
    'Ivo · I’ll go down. Keep the hose close. If you feel two pulls, give me air.',
  ],
};
export function chapterLine(chapter: Chapter, stage: number) {
  return lines[chapter][stage] || '';
}

// One sentence at the destination connects the previous job to the next location.
const connections: Record<Chapter, Record<string, string>> = {
  bridge: {
    0: 'Across the break, Mrs. Sen’s copper wire leads to the pear wall.',
    1: 'The walk ends at the laden branches. The packing boxes are waiting below.',
    workshop: 'The pears are packed. Behind the trellis, water is seeping into the seed drawers.',
    2: 'The labels are safe. Follow the spring shoots above the archive.',
    3: 'The living buds have reached the mirror. Bring the sunlight down to them.',
    finale: 'The grafts have taken. The recovered seed still needs to be cleaned.',
    packing: 'The husks are out. Stack the sieves for the climb to the drying nets.',
    4: 'With the sieves packed, the roof nets are the way to the ferry.',
    5: 'The moth can cross here, if the beans and the finch survive the trip.',
    6: 'The ferry is across. Follow the green sails to the moth garden.',
    7: 'The moth has reached the garden. Its pollen can finish Mrs. Sen’s field book.',
  },
  cart: {
    0: 'The wagon is on the line, but the signals are dark. Follow their cable across the roofs.',
    1: 'The signal cable ends at the exchange. Route the waybills before the freight moves.',
    workshop: 'The waybills have their sidings. The trays can go on the wagons now.',
    2: 'The loads are aboard. The gantry carries the line up to the winding house.',
    3: 'The cage still moves. Its shelves hold the pins for the descent.',
    finale: 'The pins are recovered. Take the loaded wagon down the incline.',
    4: 'The wagon is docked. The winding stair leads to the coupling shed.',
    5: 'At the head of the stair, the drawbars need mending before the wagons can pull together.',
    6: 'The drawbars hold. Follow the unlit spans to the inspection yard.',
    7: 'The fault runs beyond the viaduct. The inspection tram can reach the broken contacts.',
  },
  shutter: {
    0: 'The shutter holds, but water is still running below it. Follow the overflow gutters.',
    1: 'The gutters feed the header tanks. Each garden needs its own mix.',
    workshop: 'The tanks are ready. Use their pressure to seat the storm sashes.',
    2: 'With the sashes seated, the bells are audible from the gallery.',
    3: 'The cradles lead to the carillon. Listen for the answering bell.',
    finale: 'The calls have sounded. Seal the seams before more rain gets through.',
    4: 'The seams are sealed. Cross the icehouse roof to reach the lantern.',
    5: 'The icehouse leads to the lantern. Its own light will reveal the latches.',
    6: 'The iris is open. Climb the vanes to see where the lantern is pointing.',
    7: 'Below the crown is a flooded well. Take the air hose down to the lamps.',
  },
};

export function passageBeat(p: Passage) {
  const d = p.district;
  if (d.stage === 7 && d.field.music.active) return 'The lamps are lit. Back above water, the bell ropes are within reach.';
  let beat = String(d.stage);
  if (d.stage === 2 && !p.finale) beat = 'workshop';
  if (d.stage === 4 && !d.workshopComplete)
    beat = p.chapter === 'bridge' && p.sorting.round === 3 ? 'packing' : 'finale';
  return connections[p.chapter][beat] || '';
}

const recordingLengths = new Map(bank.entries.filter(e => e.kind === 'dialogue').map(e => [e.hook, e.seconds]));
const lineWindows = new Map(Object.values(lines).flat().map(line => {
  const words = line.split('·')[1].trim().split(/\s+/).length;
  return [line, Math.max(words * 0.4, recordingLengths.get(line) || 0) + 0.85];
}));
export function walkingLine(chapter: Chapter, stage: number, clock: number) {
  const line = chapterLine(chapter, stage);
  return clock >= 0.55 && clock < 0.55 + (lineWindows.get(line) || 0) ? line : '';
}
