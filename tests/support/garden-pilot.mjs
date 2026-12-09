import { neutral } from '../../src/core/player.ts';
import {
  pears,
  packingBins,
  rungSpacing,
  nearestPear,
  catchX,
} from '../../src/campaign/rooftops/pear-wall.ts';
import {
  passengers,
  nextBuoy,
  ballast,
  unsafeCompany,
} from '../../src/campaign/rooftops/pollinator-ferry.ts';

const toward = (x, y, band = 0.065) => (Math.abs(x - y) < band ? 0 : Math.sign(y - x));
// Find a legal onward crossing from either bank, including games resumed after a return trip.
function passage(s) {
  const queue = [{ bank: s.bank, banks: s.banks, first: null }],
    seen = new Set();
  for (const q of queue) {
    const key = q.bank + q.banks.join('');
    if (seen.has(key)) continue;
    seen.add(key);
    if (q.banks.every((b) => b === 1)) return q.first;
    for (const held of [-1, 0, 1, 2]) {
      if ((held >= 0 && q.banks[held] !== q.bank) || unsafeCompany({ ...q, held })) continue;
      const bank = 1 - q.bank,
        banks = [...q.banks];
      if (held >= 0) banks[held] = bank;
      queue.push({ bank, banks, first: q.first ?? held });
    }
  }
  throw Error('Unreachable ferry manifest ' + s.banks);
}
export function gardenPilot(room, kind) {
  const a = { ...neutral },
    b = { ...neutral };
  if (kind === 'orchard') {
    const s = room.orchard,
      i = s.fruit >= 0 ? s.fruit : nearestPear(s);
    if (i < 0) return [a, b];
    const p = pears[i];
    const horizontal = toward(s.climber, p.x, 0.15);
    const target = horizontal ? 0 : Math.round((p.y - 0.88) / rungSpacing);
    a.z = Math.abs(s.height - target * rungSpacing) < 0.01 ? 0 : Math.sign(s.height - target * rungSpacing);
    a.x = horizontal && s.height === 0 ? horizontal : 0;
    if (!horizontal && s.height === 0) a.z = -1;
    const dest = s.phase === 'apron' ? packingBins[p.bin].x : s.phase === 'trough' ? s.x : catchX(i);
    b.x = toward(s.trolley, dest);
    b.action = true;
    a.action =
      s.phase === 'tree' &&
      !horizontal &&
      !a.z &&
      Math.abs(s.height - s.rung * rungSpacing) < 1e-7 &&
      !b.x &&
      !s.snipHeld;
    b.jump = s.phase === 'apron' && !b.x && !s.pourHeld;
  } else {
    const s = room.ferry;
    if (s.done === 3) return [a, b];
    if (s.phase === 'sail') {
      const g = nextBuoy(s);
      a.x = toward(s.trim, ballast(s));
      b.x = toward(s.lane, g.x, 0.13);
      b.action = true;
    } else {
      const next = s.phase === 'unload' ? s.held : s.held >= 0 ? -1 : passage(s);
      const dest = next >= 0 ? passengers[next].x : 0;
      a.x = toward(s.porter, dest, 0.1);
      a.action = !a.x && !s.pressed;
    }
  }
  return [a, b];
}
