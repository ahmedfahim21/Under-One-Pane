import { reelWind } from '../../src/campaign/bridge/archive.ts';
import { expeditionActive } from '../../src/campaign/rooftops/traversal.ts';
import { roofPilot } from './roof-pilot.mjs';
export function campaignPilot(s) {
  if (expeditionActive(s.district, s.finale)) return roofPilot(s.district, s.chapter);
  const a = { x: 0, z: 0, action: false, jump: false },
    b = { ...a };
  const aim = (v, tolerance = 0.045) => (Math.abs(v) > tolerance ? Math.sign(v) : 0);
  if (s.finale) {
    if (s.chapter === 'bridge') {
      const w = s.sorting;
      if (w.round === 3) {
        const p = s.packing,
          moves = [];
        function shift(n, from, to, spare) {
          if (!n) return;
          shift(n - 1, from, spare, to);
          moves.push([from, to]);
          shift(n - 1, spare, to, from);
        }
        shift(4, 0, 2, 1);
        const pair = moves[p.moves],
          rack = pair[p.carrying ? 1 : 0];
        const x = [-2.75, 0, 2.75][rack],
          aligned = Math.abs(x - p.x) < 0.09;
        const reach = 0.66 + (p.racks[rack].length - (p.carrying ? 0 : 1)) * 0.3;
        b.action = true;
        b.z = aim(p.height - (aligned ? reach : 2.65), 0.045);
        if (!aligned && (!p.carrying || p.height > 2.34)) a.x = aim(x - p.x);
        a.action = aligned && Math.abs(p.height - reach) < 0.1 && !s.previous;
      } else {
        const direction = w.round === 1 ? -1 : 1;
        a.x = aim(-0.7 * direction - w.chute);
        a.action = !w.flight && !s.previous && !a.x;
        b.x = direction;
        b.action = w.flight && w.chaff * direction < 2.65;
      }
    } else if (s.chapter === 'cart') {
      const r = s.run,
        curve = Math.sin(r.distance * 0.115);
      a.x = aim(-curve * 0.86 - r.weight);
      a.action = r.heat > 0.28;
      b.action = r.distance >= 76 || r.speed > 3.35;
      a.jump = r.stopped;
    } else {
      const paths = [
        [
          [0.16, 2.75],
          [1.24, 2.44],
          [0.92, 1.77],
          [1.73, 1.34],
          [1.53, 0.71],
        ],
        [
          [-2.51, 2.86],
          [-1.86, 2.34],
          [-2.12, 1.95],
          [-1.27, 1.67],
          [-1.48, 0.98],
        ],
        [
          [-0.91, 3.41],
          [-0.22, 2.96],
          [-0.55, 2.51],
          [0.18, 2.12],
          [0.05, 1.55],
        ],
      ];
      const g = s.glass,
        path = paths[g.pane],
        p = path[g.segment],
        q = path[g.segment + 1];
      a.x = aim(p[0] + (q[0] - p[0]) * g.bead - g.x);
      b.z = -aim(p[1] + (q[1] - p[1]) * g.bead - g.y);
      a.action = b.action = true;
    }
  } else if (s.chapter === 'bridge') {
    const p = s.points.at(-1),
      low = s.checkpoint % 2 === 0,
      shift = [0, 0.35, -0.25, -0.22][s.checkpoint];
    const first = -1.65 + shift,
      second = 0.78 - shift;
    if (s.hooked) {
      a.jump = true;
      b.action = true;
      b.z = reelWind(s);
    } else {
      const wp = [
        [first, low ? 2.1 : 1.42],
        [second, low ? 1.66 : 2.16],
        [3.6, [2.02, 2.85, 1.25, 2.5][s.checkpoint]],
      ].find(([x]) => x > p.x + 0.04) || [3.6, 2];
      const want = Math.atan2(wp[1] - p.y, wp[0] - p.x);
      b.action = true;
      b.z = -aim(want - s.angle, 0.035);
      a.action = Math.abs(want - s.angle) < 0.15;
    }
  } else if (s.chapter === 'cart') {
    const stops = [
      [-3.85, 0.55],
      [-1.85, 1.05],
      [-3.05, 1.52],
    ];
    if (s.loaded === 3) {
      const dst = s.checkpoint % 2 === 0 ? 1.05 : 4.1;
      b.x = aim(dst - s.cart, 0.1);
      b.action = Math.abs(dst - s.cart) < 0.23;
      a.action = b.action && !s.previous;
    } else {
      const dock = [1.25, 2.65, 3.9][(s.loaded + s.checkpoint) % 3];
      b.x = aim(dock - s.cart, 0.065);
      b.action = Math.abs(dock - s.cart) < 0.55;
      const to = s.held ? s.cart + [-0.62, 0, 0.62][s.loaded] : stops[s.loaded][0],
        height = s.held ? 1.2 : stops[s.loaded][1] + 0.4;
      const aligned = Math.abs(to - s.trolley) < 0.085;
      a.z = aim(s.height - (aligned ? height : 2.98), 0.06);
      if (!aligned && s.height > 2.8) a.x = aim(to - s.trolley, 0.08);
      if (
        aligned &&
        Math.abs(s.height - height) < 0.1 &&
        Math.abs(s.swing) < 0.09 &&
        !s.drop &&
        (!s.held || (Math.abs(dock - s.cart) < 0.2 && Math.abs(s.velocity) < 0.18))
      )
        a.action = !s.previous;
    }
  } else {
    const done = Math.min(s.left, s.right) >= 0.81 && Math.abs(s.left - s.right) < 0.085;
    b.action = !done && s.pressure < 0.8;
    if (done) {
      a.action = s.pressure < 0.18 && !s.previous;
    } else {
      const left = s.left < s.right - 0.07 || (s.left < s.right + 0.07 && s.valve <= 0);
      a.x = aim((left ? -1 : 1) - s.valve);
      a.action = left ? s.valve < -0.32 : s.valve > 0.32;
    }
  }
  return [a, b];
}
