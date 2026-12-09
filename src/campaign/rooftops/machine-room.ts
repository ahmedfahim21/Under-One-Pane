import { harvest, newPearWall, pears } from './pear-wall.ts';
import { newFerry, sailFerry, passengers } from './pollinator-ferry.ts';
import { pearStation, ferryStation } from './garden-readings.ts';
import type { Control } from '../../core/player.ts';
import {
  newFreightMachines,
  shunt,
  rideLift,
  forge,
  waybills,
  landings,
  forgings,
  sidings,
  berthMarks,
} from './freight-machines.ts';
import {
  newStormMachines,
  pump,
  soundBells,
  crossIris,
  cisterns,
  bellNames,
  returns,
  echoScores,
  irisFlights,
} from './storm-machines.ts';
import type { Machine } from './work-orders.ts';

export const newMachineRoom = () => ({
  orchard: newPearWall(),
  ferry: newFerry(),
  ...newFreightMachines(),
  ...newStormMachines(),
});
export type MachineRoom = ReturnType<typeof newMachineRoom>;
export type RoomKind = keyof MachineRoom;
export function isRoom(kind?: Machine): kind is RoomKind {
  return (
    kind === 'orchard' ||
    kind === 'ferry' ||
    kind === 'points' ||
    kind === 'gears' ||
    kind === 'coupler' ||
    kind === 'locks' ||
    kind === 'bells' ||
    kind === 'iris'
  );
}
export const roomTotals = {
  orchard: pears.length,
  ferry: passengers.length,
  points: waybills.length,
  gears: landings.length,
  coupler: forgings.length,
  locks: cisterns.length,
  bells: echoScores.length,
  iris: irisFlights.length,
};
export function runMachine(r: MachineRoom, kind: RoomKind, a: Control, b: Control, dt: number) {
  switch (kind) {
    case 'orchard':
      return harvest(r.orchard, a, b, dt);
    case 'ferry':
      return sailFerry(r.ferry, a, b, dt);
    case 'points':
      return shunt(r.points, a, b, dt);
    case 'gears':
      return rideLift(r.gears, a, b, dt);
    case 'coupler':
      return forge(r.coupler, a, b, dt);
    case 'locks':
      return pump(r.locks, a, b, dt);
    case 'bells':
      return soundBells(r.bells, a, b, dt);
    case 'iris':
      return crossIris(r.iris, a, b, dt);
  }
}

const tubeNames = ['West', 'Middle', 'East'];
const lanes = ['I', 'II', 'III', 'IV'];
export type Meter = { name: string; value: string; level: number; band?: [number, number]; warn?: boolean };
export type Station = { objective: string; tips: [string, string]; meters: [Meter, Meter] };
const meter = (name: string, value: string, level: number, band?: [number, number]): Meter => ({
  name,
  value,
  level,
  band,
});
const progress = (v: number, max: number) => Math.min(v + 1, max) + ' of ' + max;
export function roomStation(r: MachineRoom, k: RoomKind): Station {
  switch (k) {
    case 'orchard':
      return pearStation(r.orchard);
    case 'ferry':
      return ferryStation(r.ferry);
    case 'points': {
      const s = r.points,
        dest = waybills[Math.min(s.done, waybills.length - 1)],
        mark = berthMarks[dest];
      return {
        objective: 'Deliver the waybills · ' + progress(s.done, waybills.length),
        tips: [
          'Steer the points left, centre or right. Tap Tool to lock the route Nell calls.',
          'Call your destination. Hold right to drive. Hold Tool to brake in the brass stripe.',
        ],
        meters: [
          meter(
            'Signal box',
            sidings[Math.round(s.lever) + 1] + (s.locked < 0 ? ' · unlocked' : ' · locked'),
            (s.lever + 1) / 2,
          ),
          meter(
            'Waybill · ' + sidings[dest],
            s.distance >= mark - 0.42 && s.speed < 0.14
              ? 'Hold brake'
              : mark - s.distance <= s.speed ** 2 / 7.6 + 0.32
                ? 'Brake now'
                : (mark - s.distance).toFixed(1) + ' m to stop',
            s.distance / 8.2,
            [(mark - 0.42) / 8.2, (mark + 0.42) / 8.2],
          ),
        ],
      };
    }
    case 'gears': {
      const s = r.gears,
        p = landings[Math.min(s.done, landings.length - 1)];
      return {
        objective: 'Bring the four locking pins back to the cage · ' + progress(s.done, landings.length),
        tips: [
          s.shore
            ? s.pulled
              ? 'Hold toward the cage and tap Jump to leap back.'
              : 'Take the brass pin with Tool.'
            : 'Hold toward the marked shelf and tap Jump.',
          'Raise with up, lower with down. Keep the cage level until Ivo jumps back.',
        ],
        meters: [
          meter(
            'Pin shelf',
            (p.side < 0 ? 'Left' : 'Right') + ' · ' + p.y.toFixed(1) + ' m',
            s.pulled ? 1 : 0,
          ),
          meter('Cage', s.height.toFixed(1) + ' m', s.height / 4.8, [(p.y - 0.38) / 4.8, (p.y + 0.38) / 4.8]),
        ],
      };
    }
    case 'coupler': {
      const s = r.coupler,
        bar = forgings[Math.min(s.done, forgings.length - 1)],
        target = bar.sites[s.rivet];
      return {
        objective: 'Forge the ' + bar.name.toLowerCase() + ' · rivet ' + progress(s.rivet, bar.sites.length),
        tips: [
          'Hold Tool to work the bellows. Ease off inside the heat band. Each blow cools the bar.',
          'Slide the hammer left or right to the bright rivet. Tap Tool while the bar is at heat.',
        ],
        meters: [
          meter('Billet heat', Math.round(s.heat * 800 + 200) + ' °C', s.heat, [
            bar.heat - 0.11,
            bar.heat + 0.11,
          ]),
          meter(
            'Hammer slide',
            Math.abs(s.head - target) < 0.145
              ? 'On the rivet'
              : target < s.head
                ? 'Slide left'
                : 'Slide right',
            (s.head + 1) / 2,
            [(target + 0.86) / 2, (target + 1.14) / 2],
          ),
        ],
      };
    }
    case 'locks': {
      const s = r.locks,
        i = Math.round(s.spout),
        t = cisterns[i],
        v = s.levels[i];
      return {
        objective: 'Blend the greenhouse water · ' + s.done + ' / ' + cisterns.length + ' beds',
        tips: [
          'Stroke left for rain or right for spring water. Release to refill before another stroke.',
          'Slide to a bed. Hold Tool to admit a measure. Tap Jump to drain a waiting measure.',
        ],
        meters: [
          meter(
            'Header pump',
            s.charge < 0
              ? s.primed
                ? 'Ready'
                : 'Return to centre'
              : s.charge
                ? 'Spring ready'
                : 'Rain ready',
            (s.lever + 1) / 2,
          ),
          meter(
            t.name,
            'Rain ' + v[0] + '/' + t.mix[0] + ' · Spring ' + v[1] + '/' + t.mix[1],
            (v[0] + v[1]) / (t.mix[0] + t.mix[1]),
          ),
        ],
      };
    }
    case 'bells': {
      const s = r.bells,
        score = echoScores[Math.min(s.done, echoScores.length - 1)],
        pitch = score[s.note],
        tube = returns[s.wave > 0 ? s.pitch : pitch];
      const station: Station = {
        objective:
          (s.done === 3 ? 'Answer across the street · phrase ' : 'Sound the roof call · phrase ') +
          progress(s.done, echoScores.length),
        tips: [
          'Slide to the written pitch and tap Tool to strike. Wait for the answer.',
          'Slide to the marked return. Tap Tool just before the echo reaches the felt.',
        ],
        meters: [
          meter(
            'Score · ' + progress(s.note, score.length),
            bellNames[pitch] + ' · mallet on ' + bellNames[Math.round(s.hammer)],
            s.hammer / 4,
            [Math.max(0, (pitch - 0.2) / 4), Math.min(1, (pitch + 0.2) / 4)],
          ),
          meter(
            'Return · ' + tubeNames[tube],
            tubeNames[Math.round(s.damper)] +
              (s.wave ? (s.wave < 0.6 ? ' · catch now' : ' · incoming') : ' · waiting'),
            s.damper / 2,
            [Math.max(0, (tube - 0.2) / 2), Math.min(1, (tube + 0.2) / 2)],
          ),
        ],
      };
      if (s.done >= 3) {
        station.tips.reverse();
        station.meters.reverse();
      }
      if (s.exchange > 0) station.objective = 'Trade instruments · Ivo takes the felt, Nell takes the mallet';
      return station;
    }
    case 'iris': {
      const s = r.iris,
        path = irisFlights[Math.min(s.done, irisFlights.length - 1)],
        row = s.done === irisFlights.length ? path.length : s.row,
        lane = path[row],
        arrived = lane === undefined;
      return {
        objective: 'Open the lantern from inside · flight ' + progress(s.done, irisFlights.length),
        tips: [
          arrived
            ? 'Pull the latch with Tool.'
            : 'Tap Jump to go forward. Steer left or right on takeoff to change lanes.',
          arrived
            ? 'The latch is in reach. Ivo can open this shutter.'
            : 'Find the etched pane. Steer the lantern and hold Tool through Ivo’s landing.',
        ],
        meters: [
          meter(
            'Inside the iris',
            'Pane ' + row + '/' + path.length + ' · lane ' + lanes[s.lane],
            row / path.length,
          ),
          meter(
            'Lantern sight',
            arrived ? 'Latch' : 'Etching ' + lanes[lane] + ' · beam ' + lanes[Math.round(s.beam)],
            s.beam / 3,
          ),
        ],
      };
    }
  }
}
