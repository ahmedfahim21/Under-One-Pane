import { gardenPilot } from './garden-pilot.mjs';
import { waybills, berthMarks, landings, forgings } from '../../src/campaign/rooftops/freight-machines.ts';
import {
  cisterns,
  filled,
  echoScores,
  returns,
  irisFlights,
} from '../../src/campaign/rooftops/storm-machines.ts';
import { neutral } from '../../src/core/player.ts';

const toward = (v, dest, band = 0.055) => (Math.abs(v - dest) < band ? 0 : Math.sign(dest - v));
export function machinePilot(room, kind) {
  if (kind === 'orchard' || kind === 'ferry') return gardenPilot(room, kind);
  const s = room[kind],
    a = { ...neutral },
    b = { ...neutral };
  switch (kind) {
    case 'points': {
      const route = waybills[s.done];
      if (route === undefined) break;
      a.x = toward(s.lever, route - 1);
      a.action = !a.x && s.locked !== route && !s.held;
      const left = berthMarks[route] - s.distance;
      b.action = left <= s.speed ** 2 / 7.6 + 0.11;
      b.x = b.action ? 0 : 1;
      break;
    }
    case 'gears': {
      const port = landings[s.done];
      if (!port) break;
      b.z = -toward(s.height, port.y);
      a.x = s.shore ? -s.shore : port.side;
      a.jump = !b.z && !s.flight && !s.jumpHeld && (!s.shore || s.pulled);
      a.action = !!s.shore;
      break;
    }
    case 'coupler': {
      const bar = forgings[s.done];
      if (!bar) break;
      a.action = s.heat < bar.heat;
      b.x = toward(s.head, bar.sites[s.rivet]);
      b.action = !b.x && !s.held && !s.blow && Math.abs(s.heat - bar.heat) < 0.07;
      break;
    }
    case 'locks': {
      const i = cisterns.findIndex((_, i) => !filled(s, i));
      if (i < 0) break;
      b.x = toward(s.spout, i);
      b.action = !b.x;
      a.x = s.primed && s.charge < 0 ? (s.levels[i][0] < cisterns[i].mix[0] ? -1 : 1) : 0;
      break;
    }
    case 'bells': {
      const pitch = echoScores[s.done]?.[s.note];
      if (pitch === undefined) break;
      a.x = toward(s.hammer, pitch);
      b.x = toward(s.damper, returns[pitch]);
      a.action = !a.x && !s.struck && !s.wave;
      b.action = !b.x && s.wave > 0 && s.wave < 0.46;
      if (s.done === 3) return [b, a];
      break;
    }
    case 'iris': {
      const path = irisFlights[s.done];
      if (!path) break;
      if (s.row === path.length) {
        a.action = true;
        break;
      }
      const lane = path[s.row];
      b.x = toward(s.beam, lane);
      b.action = true;
      a.x = Math.sign(lane - s.lane);
      a.jump = !b.x && !s.air && !s.jumpHeld;
      break;
    }
  }
  return [a, b];
}
