import { isRoom, newMachineRoom, runMachine, roomStation, roomTotals } from './machine-room.ts';
import { newHeliostat, tendGraft, grafts, graftSight, mirrorStand, graftBed, type Heliostat } from './heliostat.ts';
import { jumpRequest } from '../../core/player.ts';
import { box } from '../../core/solid.ts';
import { walkAgainstSolids, ceiling } from '../../core/collision.ts';
import type { Control } from '../../core/player.ts';
import { fieldHints, fieldStep, fieldworkNames, newFieldwork } from '../expeditions/fieldwork.ts';
import { orders, type District, type WorkOrder } from './work-orders.ts';

import { courses } from './courses.ts';
import { legAt } from './itinerary.ts';
export type TileKind = '.' | 'h' | 'l' | 's' | 'm' | 'b' | 'v';
export type Deck = {
  district: District;
  x: number;
  y: number;
  w: number;
  kind: TileKind;
  belay: boolean;
  fixture?: 'mirror' | 'bud';
};
export type Runner = {
  z: number;
  heading: number;
  moving: boolean;
  x: number;
  y: number;
  vy: number;
  platformVX?: number;
  ground: number;
  launch: number;
  belay: number;
  jumpHeld: boolean;
  airJump: boolean;
  grace: number;
  wear: number;
  buffer?: number;
  broken: Record<number, number>;
  face: number;
  stride: number;
  falls: number;
};
const runner = (): Runner => ({
  z: 0,
  heading: Math.PI / 2,
  moving: false,
  x: 0,
  y: 0,
  vy: 0,
  platformVX: 0,
  ground: 0,
  launch: 0,
  belay: 0,
  jumpHeld: false,
  airJump: false,
  grace: 0,
  wear: 0,
  broken: {},
  face: 1,
  stride: 0,
  falls: 0,
});
export function newDistrict() {
  return {
    room: newMachineRoom(),
    retryHint: 0,
    mirror: newHeliostat(),
    field: newFieldwork(),
    stage: 0,
    people: [runner(), runner()],
    // Previous saves stored the gallery boards here. The checkpoint reader translates them.
    state: [] as number[],
    elapsed: 0,
    clock: 0,
    saved: 0,
    errors: 0,
    moves: 0,
    releaseIn: 0,
    message: '',
    support: [0, 0],
    drives: [0, 0],
    belay: 0,
    workshopComplete: false,
  };
}
export type Expedition = ReturnType<typeof newDistrict>;
export { stageCount } from './itinerary.ts';

export function work(chapter: District, stage: number): WorkOrder | undefined {
  const leg = legAt(stage);
  return leg?.kind === 'machine' ? orders[chapter][leg.index] : undefined;
}
export function areaName(chapter: District, district: Expedition) {
  const leg = legAt(district.stage);
  if (leg?.kind === 'fieldwork' && chapter === 'shutter' && district.field.music.active)
    return 'The bell loft';
  if (!leg) return '';
  return leg.kind === 'fieldwork'
    ? fieldworkNames[chapter]
    : leg.kind === 'machine'
      ? orders[chapter][leg.index].name
      : courses[chapter][leg.index].name;
}
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const layouts = new Map<string, Deck[]>();
export function decks(chapter: District, stage: number, side: number) {
  const key = chapter + stage + side,
    cached = layouts.get(key);
  if (cached) return cached;
  const job = work(chapter, stage),
    result: Deck[] = [{ district: chapter, x: 0, y: 0, w: 1.85, kind: '.', belay: true }];
  let x = 0,
    y = 0;
  function add(kind: TileKind, height: number, belay = false) {
    const w = belay ? 1.85 : kind === 'b' ? 0.98 : kind === 'm' ? 1.2 : 1.39;
    const last = result[result.length - 1];
    const gap = kind === 'm' || last.kind === 'm' ? 1.4 : kind === 'h' || kind === 'l' ? 1.9 : 1.62;
    x += w + last.w + gap;
    y = height;
    result.push({ district: chapter, x, y, w, kind, belay });
  }
  if (job?.kind === 'prism') {
    for (let i = 0; i < grafts.length; i++) {
      // Keep the original station centres for saved games. The graft spans the whole gap.
      result[result.length - 1].fixture = side ? 'bud' : 'mirror';
      add('.', 0);
      add('.', 0, true);
      const [near, span, far] = result.slice(-3);
      const start = near.x + near.w, end = far.x - far.w;
      span.x = (start + end) / 2;
      span.w = (end - start) / 2;
    }
  } else if (!job) {
    const plan = courses[chapter][stage / 2],
      groups = plan.spans[side].split('|');
    groups.forEach((block, j) => {
      const level = Number(plan.profile[j]) * 0.63;
      for (let i = 0; i < block.length; i++) {
        const k = block[i] as TileKind;
        const lift = Math.sin(((i + 1) * Math.PI) / (block.length + 1)) * (j % 2 ? 0.84 : -0.48);
        add(k, level + lift);
      }
      add('.', level, true);
    });
  }
  layouts.set(key, result);
  return result;
}
// The shoot takes a moment to unroll after both gardeners wake it. The growing
// front is the same for feet, camera collisions and the rendered leaf bed.
export function graftFloor(list: Deck[], mirror: Heliostat, clock: number) {
  const result = list.slice(0, 2 * mirror.grown + 1);
  const i = result.length - 2;
  if (i < 0 || mirror.openedAt === undefined || mirror.openedAt < 0) return result;
  const t = clamp((clock - mirror.openedAt) / 0.85, 0, 1);
  if (t < 1) {
    const d = result[i], w = d.w * t * t * (3 - 2 * t);
    result[i] = { ...d, x: d.x - d.w + w, w };
  }
  return result;
}
export function deckAt(d: Deck, index: number, time: number, drive: number, wear = 0) {
  const slide =
    d.kind !== 'm'
      ? 0
      : d.district === 'cart'
        ? (drive - 0.5) * 1.45 + 0.22 * Math.sin(time * 1.45 + index * 0.83)
        : Math.sin(time * 1.45 + index * 0.83) * 0.52;
  return {
    x: d.x + slide,
    y:
      d.y -
      (d.kind === 'b' ? Math.min(1, wear / fractureTime(d.district)) * 0.065 : 0) +
      (d.kind === 'v' ? drive * 0.94 : d.kind === 'm' ? 0.16 * Math.cos(time * 1.45 + index * 0.83) : 0),
  };
}
export function activeDeck(d: Deck, support: number) {
  return d.kind === 'h' ? support > 0.5 : d.kind === 'l' ? support < -0.5 : true;
}
export function deckUnderBoots(list: Deck[], p: Runner, clock: number, drive: number, support: number) {
  let nearest: { x: number; y: number; w: number } | undefined;
  for (let i = 0; i < list.length; i++) {
    const d = list[i];
    if (
      Math.abs(d.x - p.x) > d.w + 1 ||
      Math.abs(p.z) > roofHalfDepth ||
      p.broken[i] !== undefined ||
      !activeDeck(d, support)
    )
      continue;
    const at = deckAt(d, i, clock, drive, p.ground === i ? p.wear : 0);
    if (
      Math.abs(at.x - p.x) <= d.w &&
      at.y <= p.y + 0.015 &&
      p.y - at.y <= 2.8 &&
      (!nearest || at.y > nearest.y)
    )
      nearest = { ...at, w: d.w };
  }
  return nearest;
}
export function nextDeck(list: Deck[], p: Runner) {
  const i = p.ground < 0 ? p.launch : p.ground;
  return clamp(i + (p.face < 0 ? -1 : 1), 0, list.length - 1);
}
export const glassReset = 2.25;
export const fractureTime = (chapter: District) => (chapter === 'shutter' ? 0.62 : 0.88);
export const roofHalfDepth = 1.52;
export const roofSignal = { z: -1.33, height: 1.82 } as const;
export function roofSolids(
  list: Deck[],
  x: number,
  clock: number,
  drive: number,
  support: number,
  reach = 3,
  broken?: Record<number, number>,
  occupant?: Pick<Runner, 'ground' | 'wear'>,
  laneZ = 0,
  previous?: { clock: number; drive: number },
) {
  return list.flatMap((d, i) => {
    if (Math.abs(d.x - x) > d.w + reach + 1) return [];
    const at = deckAt(d, i, clock, drive, occupant?.ground === i ? occupant.wear : 0),
      surfaces = [];
    if (d.belay) surfaces.push(box(at.x, laneZ - 0.28, 2.9, 1.65, at.y - 0.35, at.y - 7.95));
    if (activeDeck(d, support) && broken?.[i] === undefined) {
      const slab = box(at.x, laneZ, d.w * 2, roofHalfDepth * 2, at.y, at.y - 0.18);
      if (previous && (d.kind === 'v' || d.kind === 'm')) {
        // A rising top can reach the boots between frames. Resolve that as a landing,
        // before the horizontal sweep treats those boots as embedded in the slab.
        const old = deckAt(d, i, previous.clock, previous.drive);
        slab.step = Math.max(0.001, at.y - old.y + 0.001);
      }
      surfaces.push(slab);
    }
    const fittingStart = surfaces.length;
    if (d.belay || d.kind === 'h' || d.kind === 'l') {
      const z = laneZ + roofSignal.z;
      surfaces.push(box(at.x, z, 0.21, 0.21, at.y + 0.055, at.y),
        box(at.x, z, 0.09, 0.09, at.y + roofSignal.height - 0.31, at.y),
        box(at.x, z, 0.28, 0.28, at.y + roofSignal.height, at.y + roofSignal.height - 0.34));
    }
    if (d.fixture) {
      const f = d.fixture === 'bud' ? graftBed : mirrorStand;
      surfaces.push(box(at.x + f.x, laneZ + f.z, f.width, f.depth, at.y + f.height, at.y));
    }
    return surfaces.map((s, j) => ({ ...s, fitting: j >= fittingStart }));
  });
}
function move(
  list: Deck[],
  p: Runner,
  c: Control,
  support: number,
  drive: number,
  previousDrive: number,
  clock: number,
  dt: number,
) {
  for (const [index, when] of Object.entries(p.broken)) {
    if (clock - when >= glassReset) delete p.broken[Number(index)];
  }
  const steerZ = c.action ? 0 : c.z;
  const speed = (3.75 * (c.boost ?? 1) * dt) / Math.max(1, Math.hypot(c.x, steerZ));
  const dx = c.x * speed,
    dz = steerZ * speed;
  if (dx || dz) p.heading = Math.atan2(dx, dz);
  if (dx) p.face = Math.sign(dx);
  const old = p.ground;
  let deckVX = 0,
    deckVY = 0;
  if (old >= 0) p.launch = old;
  if (old >= 0) {
    const d = list[old];
    p.wear = d.kind === 'b' ? p.wear + dt : 0;
    const at = deckAt(d, old, clock, drive, p.wear);
    if (d.kind === 'm' || d.kind === 'v') {
      const prior = deckAt(d, old, clock - dt, previousDrive);
      p.x += at.x - prior.x;
      if (dt > 0 && d.district !== 'bridge') {
        deckVX = (at.x - prior.x) / dt;
        deckVY = (at.y - prior.y) / dt;
      }
    }
    p.y = at.y;
    if (p.wear >= fractureTime(d.district)) p.broken[old] = clock;
    if (!activeDeck(d, support) || p.broken[old] !== undefined) {
      p.ground = -1;
      p.grace = 0.08;
    }
  }
  const surfaces = roofSolids(
    list,
    p.x,
    clock,
    drive,
    support,
    3,
    p.broken,
    p,
    0,
    old < 0 && list[0].district !== 'bridge' ? { clock: clock - dt, drive: previousDrive } : undefined,
  );
  const fromX = p.x,
    fromZ = p.z;
  // A rider keeps the deck's departure velocity in flight. Steering against it brakes sooner.
  const drift = old < 0 ? (p.platformVX ?? 0) : 0;
  const drag = drift * c.x < 0 ? 3.5 : 1.65;
  const coast = (drift * -Math.expm1(-drag * dt)) / drag;
  walkAgainstSolids(surfaces, p, clamp(p.x + dx + coast, -1.7, list.at(-1)!.x + 1.7), p.z + dz);
  const blocked = Math.abs(p.x - fromX - dx - coast) > 0.001;
  p.platformVX = blocked ? 0 : drift * Math.exp(-drag * dt);
  p.moving = (dx !== 0 || dz !== 0) && Math.hypot(p.x - fromX, p.z - fromZ) > 0.001;
  if (jumpRequest(p, c.jump, p.ground >= 0 || p.grace > 0, !p.airJump, dt)) {
    const grounded = p.ground >= 0 || p.grace > 0;
    p.vy = (grounded && old >= 0 && list[old].kind === 's' ? 6.9 : 5.25) + deckVY;
    p.airJump = !grounded;
    p.ground = -1;
    p.grace = 0;
  }
  if (p.ground >= 0) {
    const d = list[p.ground],
      at = deckAt(d, p.ground, clock, drive);
    if (Math.abs(p.x - at.x) > d.w || Math.abs(p.z) > roofHalfDepth) {
      p.ground = -1;
      p.grace = 0.12;
    }
  }
  if (p.ground < 0) {
    if (old >= 0) {
      p.platformVX = blocked ? 0 : deckVX;
      if (p.grace > 0) p.vy = deckVY;
    }
    p.grace = Math.max(0, p.grace - dt);
    const before = p.y;
    const glide = list[0].district === 'bridge' && support !== 0 && c.jump && p.vy < 0;
    const downpour = list[0].district === 'shutter' && list[p.launch].kind === 'b' && support === 0;
    p.vy -= (glide ? 5.8 : downpour ? 17 : 13) * dt;
    const end = p.y + (p.vy - deckVY) * dt;
    p.y = ceiling(surfaces, p, end);
    if (p.y < end) p.vy = 0;
    // A descending shoulder can meet a globe or mirror after the horizontal sweep.
    // Resolve that contact before drawing or choosing the landing deck.
    if (p.y < before) {
      const fittings = surfaces.filter(s => s.fitting && before >= s.top && p.y < s.top);
      if (fittings.length) walkAgainstSolids(fittings, p, p.x, p.z);
    }
    for (let i = 0; i < list.length; i++) {
      const d = list[i];
      if (Math.abs(d.x - p.x) > d.w + 1 || !activeDeck(d, support)) continue;
      const at = deckAt(d, i, clock, drive),
        previous = deckAt(d, i, clock - dt, previousDrive);
      if (
        p.vy * dt <= Math.max(0, at.y - previous.y) &&
        Math.abs(p.z) <= roofHalfDepth &&
        Math.abs(p.x - at.x) <= d.w &&
        before >= previous.y - 0.015 &&
        p.y <= at.y &&
        p.broken[i] === undefined
      ) {
        p.ground = i;
        p.platformVX = 0;
        p.y = at.y;
        p.vy = 0;
        p.airJump = false;
        p.wear = 0;
        break;
      }
    }
  }
  if (p.ground >= 0 && list[p.ground].belay) p.belay = p.ground;
  if (p.y < -4) {
    const d = list[p.belay];
    p.x = d.x;
    p.z = 0;
    p.moving = false;
    p.y = d.y;
    p.vy = 0;
    p.ground = p.belay;
    p.airJump = false;
    p.wear = 0;
    p.grace = 0;
    p.buffer = 0;
    p.platformVX = 0;
    p.falls++;
  }
  if (p.moving && p.y >= -4 && Math.abs(p.x - fromX) <= Math.abs(dx) + 0.01)
    p.stride += Math.hypot(p.x - fromX, p.z - fromZ);
}
export function advance(e: Expedition, chapter: District, a: Control, b: Control) {
  e.stage++;
  if (chapter === 'bridge' && e.stage === 1) {
    e.room.orchard.snipHeld = a.action;
    e.room.orchard.pourHeld = b.jump;
  }
  if (chapter === 'bridge' && e.stage === 5) e.room.ferry.pressed = a.action;
  e.people = [runner(), runner()];
  e.releaseIn = 0;
  e.retryHint = 0;
  e.state = [];
  e.clock = 0;
  e.belay = 0;
  e.message = '';
  e.support = [0, 0];
  e.drives = [0, 0];
  e.saved++;
}
export function expeditionActive(e: Expedition, finale: boolean) {
  const leg = legAt(e.stage);
  if (!leg) return false;
  if (!('interlude' in leg)) return true;
  return leg.interlude === 'workshop' ? finale : e.workshopComplete;
}
export function stepDistrict(e: Expedition, chapter: District, a: Control, b: Control, dt: number) {
  if (legAt(e.stage)?.kind === 'fieldwork') {
    e.elapsed += dt;
    e.clock += dt;
    const { done, save } = fieldStep(e.field, chapter, a, b, dt);
    if (done) advance(e, chapter, a, b);
    else if (save) e.saved++;
    return;
  }
  if (e.releaseIn > 0) {
    e.elapsed += dt;
    e.clock += dt;
    e.releaseIn = Math.max(0, e.releaseIn - dt);
    if (!e.releaseIn) advance(e, chapter, a, b);
    return;
  }
  const job = work(chapter, e.stage),
    inputs = [a, b],
    lists = [decks(chapter, e.stage, 0), decks(chapter, e.stage, 1)];
  e.clock += dt;
  e.elapsed += dt;
  if (isRoom(job?.kind)) {
    const k = job.kind,
      machine = e.room[k],
      before = machine.done,
      faults = machine.faults;
    const legs = e.room.ferry.legs;
    runMachine(e.room, k, a, b, dt);
    if (machine.done > before) {
      e.moves++;
      e.saved++;
      if (machine.done === roomTotals[k]) e.releaseIn = 1.06;
    }
    if (k === 'ferry' && legs !== e.room.ferry.legs && before === machine.done) e.saved++;
    e.retryHint = machine.faults > faults ? 2.3 : Math.max(0, e.retryHint - dt);
    e.errors += machine.faults - faults;
    return;
  }
  if (job?.kind === 'prism') {
    const s = e.mirror,
      index = s.grown * 2;
    const ready = inputs.map((_, i) => e.people[i].ground === index && index < lists[i].length - 1);
    const active = inputs.map((input, i) => ready[i] && input.action);
    const left = s.grown < grafts.length;
    for (let i = 0; i < 2; i++) {
      const list = graftFloor(lists[i], s, e.clock);
      move(
        list,
        e.people[i],
        active[i] ? { ...inputs[i], x: 0, z: 0, jump: false } : inputs[i],
        0,
        0,
        0,
        e.clock,
        dt,
      );
    }
    if (left && tendGraft(s, { ...a, action: active[0] }, { ...b, action: active[1] }, dt)) {
      s.openedAt = e.clock;
      e.moves++;
      e.saved++;
    }
    if (!left && e.people.every((p, i) => p.ground === lists[i].length - 1)) advance(e, chapter, a, b);
    return;
  }
  const previousDrives = [...e.drives];
  inputs.forEach((c, side) => {
    e.support[1 - side] = c.action ? ((c.toolZ ?? c.z) > 0.25 ? -1 : 1) : 0;
    const dest = c.action ? ((c.toolZ ?? c.z) > 0.25 ? 0 : 1) : 0;
    e.drives[1 - side] += (dest - e.drives[1 - side]) * Math.min(1, dt * 3.6);
  });
  for (let i = 0; i < 2; i++)
    move(lists[i], e.people[i], inputs[i], e.support[i], e.drives[i], previousDrives[i], e.clock, dt);
  if (!job) {
    const reached = Math.min(e.people[0].belay, e.people[1].belay);
    if (reached > e.belay) {
      e.belay = reached;
      e.saved++;
    }
    if (e.people.every((p, i) => p.ground === lists[i].length - 1)) advance(e, chapter, a, b);
    return;
  }
}
export function districtHints(e: Expedition, chapter: District): [string, string, string] {
  if (legAt(e.stage)?.kind === 'fieldwork') return fieldHints(e.field, chapter);
  const job = work(chapter, e.stage);
  if (job && isRoom(job.kind)) {
    const station = roomStation(e.room, job.kind);
    const retry = {
      orchard: e.room.orchard.fault,
      ferry: e.room.ferry.fault,
      points: 'Waybill returned. Lock the named siding and brake inside its stripe.',
      gears: 'The safety sling caught Ivo. Line up the shelf before jumping.',
      coupler: 'The rivet missed. Check the bright head and the heat band.',
      locks: 'Overflow. That bed already has enough of this water.',
      bells: 'That call rang through. Start this phrase again and catch the returning light.',
      iris: 'The pane gave way. Keep the etched pane lit through the landing.',
    };
    const objective = e.releaseIn
      ? job.name + ' · complete'
      : e.retryHint && retry[job.kind]
        ? retry[job.kind]
        : station.objective;
    return [
      objective,
      station.tips[0].replaceAll('Tool', 'F / X').replaceAll('Jump', 'G / A'),
      station.tips[1].replaceAll('Tool', 'K / X').replaceAll('Jump', 'L / A'),
    ];
  }
  if (job?.kind === 'prism') {
    const s = e.mirror,
      g = grafts[s.grown];
    if (!g)
      return [
        'Cross the last living shoot to the far landing.',
        'Walk the woven stems to the far landing.',
        'Meet Ivo on the last ledge.',
      ];
    const sight = graftSight(s), station = s.grown * 2;
    const atMirror = e.people[0].ground === station, atBed = e.people[1].ground === station;
    const ivo = !atMirror ? 'Walk the woven stems to the next mirror.'
      : !s.powered ? 'Hold F / X to shine the mirror through the ' + g.name + ' ring.'
      : !sight.onMark ? 'Keep holding F / X. Steer ' + (sight.aimError > 0 ? 'right' : 'left') + ' to the ' + g.name + ' ring.'
      : 'Mirror aligned. Keep holding F / X and release the direction.';
    const nell = !atBed ? 'Walk the woven stems to the next planting bed.'
      : !s.blowing ? 'Hold K / X to take control of the bud.'
      : !s.powered || !sight.onMark ? 'Keep holding K / X. Wait for Ivo’s beam to pass through the ring.'
      : !sight.onBud ? 'Keep holding K / X. Steer ' + (sight.leafError > 0 ? 'right' : 'left') + ' until the bud catches the beam.'
      : 'Bud in the light. Keep holding K / X and release the direction.';
    return [
      'Wake the western grafts · ' + s.grown + ' / 3',
      ivo, nell,
    ];
  }
  const section = courses[chapter][e.stage / 2];
  return [
    section.line,
    ...e.people.map((p, i) => {
      const other = decks(chapter, e.stage, 1 - i),
        partner = e.people[1 - i];
      const d = other[Math.max(0, nextDeck(other, partner))];
      const key = i ? 'K / X' : 'F / X';
      const help =
        d.kind === 'l'
          ? 'Hold ' + key + ' + down to lower your partner’s deck.'
          : d.kind === 'h'
            ? 'Hold ' + key + ' to open your partner’s deck.'
            : d.kind === 'v'
              ? 'Hold ' + key + ' to lift the other walk.'
              : 'Double-jump the breaks. Springs throw you higher.';
      return p.ground === decks(chapter, e.stage, i).length - 1
        ? 'At the belay. Keep working your partner’s walk.'
        : help;
    }),
  ] as [string, string, string];
}
