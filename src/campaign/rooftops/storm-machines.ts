import type { Control } from '../../core/player.ts';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const cisterns = [
  { name: 'Fern bed', mix: [3, 1] },
  { name: 'Pear roots', mix: [1, 3] },
  { name: 'Window boxes', mix: [2, 2] },
];
export const bellHandoffTime = 3.3;
// Walk around opposite ends of the three receiver pedestals when swapping instruments.
export function bellWalk(seat: number, hammerX: number, damperX: number, t: number) {
  const from = seat ? damperX : hammerX,
    to = seat ? hammerX : damperX;
  const near = seat ? 1.68 : -0.1,
    far = seat ? -0.1 : 1.68,
    end = seat ? 2.47 : -2.47;
  if (t <= 0) return { x: from, z: near, facing: Math.PI };
  if (t >= 1) return { x: to, z: far, facing: Math.PI };
  const first = Math.abs(end - from),
    cross = Math.abs(far - near),
    last = Math.abs(to - end);
  const distance = (first + cross + last) * t;
  if (distance < first)
    return {
      x: from + Math.sign(end - from) * distance,
      z: near,
      facing: (Math.sign(end - from) * Math.PI) / 2,
    };
  if (distance < first + cross)
    return { x: end, z: near + Math.sign(far - near) * (distance - first), facing: far < near ? Math.PI : 0 };
  return {
    x: end + Math.sign(to - end) * (distance - first - cross),
    z: far,
    facing: (Math.sign(to - end) * Math.PI) / 2,
  };
}
export const bellNames = ['C', 'E', 'G', 'A', 'High C'];
export const returns = [2, 0, 1, 2, 0];
export const echoScores = [
  [0, 2, 1],
  [3, 1, 4, 2],
  [4, 3, 0, 2, 1],
  [0, 4, 1, 3, 0, 2, 4, 1],
];
// Each flight begins where the previous landing ends. Ivo can jump one lane sideways per row.
export const irisFlights = [
  [1, 0, 0, 1, 2, 1],
  [2, 3, 2, 2, 1, 0, 1],
  [0, 1, 2, 3, 3, 2, 1, 2],
];
export const flightStart = (n: number) => (n ? irisFlights[n - 1].at(-1)! : 1);

export function newStormMachines() {
  return {
    locks: {
      done: 0,
      lever: 0,
      primed: true,
      charge: -1,
      spout: 1,
      levels: [
        [0, 0],
        [0, 0],
        [0, 0],
      ],
      valve: false,
      flushHeld: false,
      faults: 0,
      flow: 0,
      outlet: 1,
      liquid: 0,
    },
    bells: {
      done: 0,
      note: 0,
      hammer: 2,
      damper: 1,
      wave: 0,
      pitch: -1,
      exchange: 0,
      struck: false,
      catching: false,
      felt: 0,
      faults: 0,
      ring: 0,
    },
    iris: {
      done: 0,
      row: 0,
      lane: 1,
      beam: 1,
      from: 1,
      dest: 1,
      air: 0,
      jumpHeld: false,
      focus: false,
      faults: 0,
      recoil: 0,
      missedRow: 0,
    },
  };
}
type Storm = ReturnType<typeof newStormMachines>;
export const filled = (s: Storm['locks'], i: number) => cisterns[i].mix.every((n, j) => s.levels[i][j] === n);

export function pump(s: Storm['locks'], a: Control, b: Control, dt: number) {
  if (s.done === cisterns.length) return;
  s.spout = clamp(s.spout + b.x * 1.12 * dt, 0, 2);
  const pipe = Math.round(s.spout);
  const seated = Math.abs(s.spout - pipe) < 0.15;
  s.flow = Math.max(0, s.flow - dt);
  s.valve = b.action && seated;
  if (Math.abs(a.x) > 0.15) s.lever = clamp(s.lever + a.x * dt * 1.65, -1, 1);
  else s.lever -= Math.sign(s.lever) * Math.min(Math.abs(s.lever), dt * 1.9);
  if (Math.abs(s.lever) < 0.22) s.primed = true;
  if (s.charge < 0 && s.primed && Math.abs(s.lever) > 0.87) {
    s.charge = s.lever < 0 ? 0 : 1;
    s.primed = false;
  }
  if (s.valve && !s.flow && s.charge >= 0 && !filled(s, pipe)) {
    if (s.levels[pipe][s.charge] < cisterns[pipe].mix[s.charge]) {
      s.levels[pipe][s.charge]++;
      if (filled(s, pipe)) s.done++;
    } else s.faults++; // The overflow returns just this measure to the roof gutter.
    s.outlet = pipe;
    s.liquid = s.charge;
    s.charge = -1;
    s.flow = 0.55;
  }
  if (b.jump && !s.flushHeld && s.charge >= 0) {
    s.charge = -1;
    s.primed = false;
  }
  s.flushHeld = b.jump;
}

export function soundBells(s: Storm['bells'], a: Control, b: Control, dt: number) {
  const score = echoScores[s.done];
  if (!score) return;
  if (s.exchange > 0) {
    s.exchange = Math.max(0, s.exchange - dt);
    s.struck = b.action;
    s.catching = a.action;
    return;
  }
  // The last call is answered across the street. The two operators exchange instruments.
  const [striker, catcher] = s.done === 3 ? [b, a] : [a, b];
  s.hammer = clamp(s.hammer + striker.x * 1.65 * dt, 0, 4);
  s.damper = clamp(s.damper + catcher.x * 1.45 * dt, 0, 2);
  s.felt = Math.max(0, s.felt - dt);
  if (catcher.action && !s.catching) s.felt = 0.66;
  s.catching = catcher.action;
  const swung = striker.action && !s.struck;
  s.struck = striker.action;
  s.ring = Math.max(0, s.ring - dt);
  if (s.wave > 0) {
    s.wave = Math.max(0, s.wave - dt);
    if (s.wave) return;
    if (s.pitch === score[s.note] && s.felt > 0 && Math.abs(s.damper - returns[s.pitch]) < 0.23) {
      if (++s.note === score.length) {
        s.done++;
        s.note = 0;
        if (s.done === 3) {
          s.exchange = bellHandoffTime;
          s.felt = 0;
          s.ring = 0;
        }
      }
    } else {
      s.note = 0;
      s.faults++;
    }
  } else if (swung && Math.abs(s.hammer - Math.round(s.hammer)) < 0.22) {
    s.pitch = Math.round(s.hammer);
    s.wave = 1.58;
    s.ring = 1.78;
  }
}

const smooth = (x: number) => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};
export const irisJumpTime = 0.64;
export const rewindTime = (row: number) => 1.23 + 0.34 * row;
export function irisFooting(s: Storm['iris']) {
  if (s.recoil > 0) {
    const duration = rewindTime(s.missedRow),
      time = duration - s.recoil;
    const roll = smooth((time - 0.68) / (duration - 0.9));
    const drop = Math.min(time, 0.24),
      height =
        -6.25 * drop * drop + 0.52 * smooth((time - 0.24) / 0.44) - 0.16 * smooth((0.22 - s.recoil) / 0.22);
    return {
      lane: s.dest + (s.lane - s.dest) * roll,
      row: s.missedRow * (1 - roll),
      y: height,
      vertical: time < 0.24 ? -12.5 * drop : 0,
      airborne: time < 0.24,
    };
  }
  const u = s.air ? 1 - s.air / irisJumpTime : 0;
  return {
    lane: s.air ? s.from + (s.dest - s.from) * u : s.lane,
    row: s.row + u,
    y: 3.08 * u * (1 - u),
    vertical: s.air ? (3.08 / irisJumpTime) * (1 - 2 * u) : 0,
    airborne: s.air > 0,
  };
}
export function crossIris(s: Storm['iris'], a: Control, b: Control, dt: number) {
  const path = irisFlights[s.done];
  if (!path) return;
  s.beam = clamp(s.beam + b.x * 1.3 * dt, 0, 3);
  s.focus = b.action;
  const jump = a.jump && !s.jumpHeld;
  s.jumpHeld = a.jump;
  if (s.recoil > 0) {
    s.recoil = Math.max(0, s.recoil - dt);
    return;
  }
  if (s.air > 0) {
    s.air = Math.max(0, s.air - dt);
    if (s.air) return;
    if (s.dest === path[s.row] && s.focus && Math.abs(s.beam - s.dest) < 0.32) {
      s.lane = s.dest;
      s.row++;
    } else {
      s.missedRow = s.row + 1;
      s.lane = flightStart(s.done);
      s.row = 0;
      s.faults++;
      s.recoil = rewindTime(s.missedRow);
    }
    return;
  }
  if (s.row === path.length) {
    if (a.action) {
      s.done++;
      s.row = 0;
    }
    return;
  }
  if (jump && !s.recoil) {
    s.from = s.lane;
    s.dest = clamp(s.lane + (Math.abs(a.x) > 0.36 ? Math.sign(a.x) : 0), 0, 3);
    s.air = irisJumpTime;
  }
}
