import type { Station } from './machine-room.ts';
import { pears, packingBins, binReach, catchRadius, catchX, hookAtStem, nearestPear, type PearWall } from './pear-wall.ts';
import { bankNames, passengers, nextBuoy, unsafeCompany, type Ferry } from './pollinator-ferry.ts';

export function pearStation(s: PearWall): Station {
  const i = s.fruit < 0 ? nearestPear(s) : s.fruit;
  const objective = 'Clip, catch and pack the pears · ' + s.done + ' / 6 packed';
  if (i < 0) return {
    objective, tips: ['', ''],
    meters: [{ name: 'Pruning hook', value: 'Harvest complete', level: 1 },
      { name: 'Packing box', value: 'All pears packed', level: 1 }],
  };
  const p = pears[i], bin = packingBins[p.bin];
  const tree = s.phase === 'tree', carrying = s.phase === 'apron';
  const dx = p.x - s.climber;
  const onGround = s.rung === 0 && s.height === 0;
  const within = hookAtStem(s, i);
  const atCatch = Math.abs(s.trolley - catchX(i)) < catchRadius;
  const catchReady = atCatch && s.apron;
  const atBin = Math.abs(s.trolley - bin.x) < binReach;
  let hook = 'Stem cut';
  let ivo = onGround || s.done === pears.length - 1
    ? 'Wait for Nell to pack the pear.'
    : 'Hold Down / stick to climb down and unlock the ladder wheels.';
  if (tree) {
    if (within) {
      hook = 'Stem within reach';
      ivo = catchReady ? 'Nell is ready. Tap Tool to cut the stem.' : 'Hold here until Nell opens the apron at the catch ring.';
    } else if (Math.abs(dx) > 0.38) {
      hook = onGround ? 'Wheels unlocked' : 'Wheels locked';
      ivo = onGround ? 'Roll ' + (dx < 0 ? 'left' : 'right') + ' beneath the marked pear.' : 'Hold Down / stick to climb all the way down. The wheels unlock at the bottom.';
    } else {
      hook = 'Ladder aligned';
      ivo = s.height + 0.88 > p.y ? 'Use Down / stick to climb down to the marked stem.' : 'Use Up / stick to climb up to the marked stem.';
    }
  }
  let nell = 'Hold Tool to open the apron at the catch ring.';
  let apron = atCatch ? 'In position' : 'Catch ring';
  if (carrying) {
    apron = bin.name;
    nell = atBin ? 'Tap Jump to tip the pear into the ' + bin.name + ' box.' :
      'Roll ' + (bin.x < s.trolley ? 'left' : 'right') + ' to the marked ' + bin.name + ' box.';
  } else if (s.phase === 'trough') {
    apron = 'Pear in gutter';
    nell = 'Roll alongside the fallen pear and hold Tool to scoop it up.';
  } else if (!atCatch) {
    nell = 'Roll ' + (catchX(i) < s.trolley ? 'left' : 'right') + ' to the blue catch ring. Hold Tool there.';
  } else if (s.apron) {
    apron = 'Ready to catch';
    nell = tree ? 'Keep holding Tool here. Ivo can cut now.' : 'Keep holding Tool until the pear lands.';
  }
  return {
    objective, tips: [ivo, nell],
    meters: [
      { name: 'Pruning hook', value: hook, level: s.height / 4.15 },
      { name: carrying ? 'Packing box' : 'Catching apron', value: apron, level: (s.trolley + 3.72) / 7.44 },
    ],
  };
}
export function ferryStation(s: Ferry): Station {
  const aboard = s.phase === 'sail',
    unloading = s.phase === 'unload',
    dest = 1 - s.bank;
  const cargo = s.held < 0 ? 'Empty' : passengers[s.held].name,
    moored = Math.abs(s.porter) < 0.48,
    near = passengers.findIndex((p) => Math.abs(p.x - s.porter) < 0.53);
  const buoy = nextBuoy(s),
    way = buoy.x === 0 ? 'Middle landing' : buoy.x < 0 ? 'Left reed gap' : 'Right reed gap';
  return {
    objective:
      'Ferry the finch, moth and beans · ' +
      s.banks.filter((v, i) => v === 1 && !(s.held === i && aboard)).length +
      ' / 3 on dry land',
    tips: [
      aboard
        ? 'Cross the deck left or right to keep the mast upright through the reeds.'
        : unloading
          ? 'Carry the ' + cargo.toLowerCase() + ' to its matching berth. Tap Tool to set it down.'
          : s.held >= 0
            ? 'Carry your passenger to the brass cleat. Tap Tool to cast off, or return it to its berth.'
            : 'Walk to a passenger and tap Tool to lift. Tap Tool at the brass cleat to sail empty.',
      aboard
        ? 'Hold Tool to fill the sail. Steer left or right between the lit reeds, then return to the middle.'
        : unloading
          ? 'Watch the banks. Plan who needs a return trip.'
          : 'Plan the return together. Finch eats moth. Moth eats beans. One passenger per crossing.',
    ],
    meters: [
      aboard
        ? {
            name: 'Ballast',
            value: Math.abs(s.heel) < 0.38 ? 'Mast steady' : s.heel > 0 ? 'Step right' : 'Step left',
            level: 0.5 + s.heel / 3,
            band: [0.34, 0.66],
          }
        : {
            name: bankNames[s.bank] + ' quay',
            value:
              s.held >= 0
                ? cargo + ' in hand'
                : moored
                  ? 'Brass cleat'
                  : near < 0
                    ? 'Walk the quay'
                    : passengers[near].name,
            level: (s.porter + 3.65) / 7.05,
          },
      aboard
        ? {
            name: bankNames[dest] + ' bound',
            value: way,
            level: (s.lane + 2.25) / 4.5,
            band: [(buoy.x + 1.65) / 4.5, (buoy.x + 2.85) / 4.5],
          }
        : {
            name: 'Harbour book',
            value: unloading
              ? 'Unloading ' + cargo
              : unsafeCompany(s)
                ? 'Check company ashore'
                : 'Safe to leave',
            level: s.banks.filter((v) => v === 1).length / 3,
          },
    ],
  };
}
