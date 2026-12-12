import { atCatch, canLift, crossingBend, innerEdge, landmarks, vineCenter } from '../campaign/bridge/crossing.ts';
import { isRoom, roomStation } from '../campaign/rooftops/machine-room.ts';
import { work } from '../campaign/rooftops/traversal.ts';
import { graftSight, grafts, mirrorTolerance } from '../campaign/rooftops/heliostat.ts';
import { jointDistance, brakeRate, lines, otherEnd, sidings } from '../campaign/expeditions/rail-grid.ts';
import { intakes, submerged } from '../campaign/expeditions/diving-bell.ts';
import { specimens, species, genotype } from '../campaign/expeditions/pollinator.ts';
import { vineTip } from '../campaign/bridge/archive.ts';
import { rackX } from '../campaign/bridge/seed-house.ts';
import { cracks } from '../campaign/shutter/glazing.ts';
import { controlMode, type CampaignSession } from '../campaign/session.ts';

type Reading = { name: string; value: string; level: number; band?: [number, number]; warn?: boolean };
type Pair = [Reading, Reading];

export function readings(s: CampaignSession): Pair | undefined {
  const p = s.passage,
    d = p.district,
    { rail, dive, music } = d.field;
  if (!s.travelling && s.chapter === 'bridge' && !s.state.latched) {
    const v = s.state;
    if (v.blowing && v.bend >= crossingBend) {
      const slipping = canLift(v);
      const onSpan = Math.abs(v.seed.x) < innerEdge;
      const offset = v.seed.z - vineCenter(v.seed.x);
      return [
        onSpan ? {
          name: 'Balance',
          value: v.lifting ? 'Riding the gust' : slipping ? 'Slipping' : Math.abs(offset) < 0.24 ? 'Centred' : 'Near the edge',
          level: 0.5 + offset / 1.6, band: [0.23, 0.77], warn: slipping,
        } : {
          name: 'Brass catch', value: atCatch(v) ? 'In reach' : 'Across the gap',
          level: (v.seed.x + innerEdge) / (landmarks.latch.x + innerEdge),
        },
        {
          name: 'Updraft', value: v.lifting ? 'Lifting Ivo' : slipping ? 'Catch Ivo' : 'Fan steady',
          level: v.bend, warn: slipping,
        },
      ];
    }
    return [
      {
        name: 'Living span',
        value: v.growth === 0 ? 'Plant a seed' : v.growth < 1 ? 'Rooting · ' + Math.round(v.growth * 100) + '%' : 'Fully grown',
        level: v.growth,
      },
      {
        name: 'Wind station',
        value: v.growth < 1 ? 'Waiting for the shoot' : Math.round(v.bend * 100) + '% across',
        level: v.bend,
      },
    ];
  }
  if (!s.travelling || p.won) return;
  const mode = controlMode(s, 0);
  const job = work(p.chapter, d.stage);
  if (job && isRoom(job.kind)) return roomStation(d.room, job.kind).meters;
  if (p.chapter === 'bridge' && d.stage === 3 && d.mirror.grown < 3) {
    const m = d.mirror,
      g = grafts[m.grown],
      sight = graftSight(m);
    return [
      {
        name: g.name + ' mirror ring',
        value: !m.powered ? 'Mirror dark' : sight.onMark ? 'Through the ring' : 'Aim ' + (sight.aimError > 0 ? 'right' : 'left'),
        level: (m.aim + 1) / 2,
        band: [(g.beam - mirrorTolerance + 1) / 2, (g.beam + mirrorTolerance + 1) / 2],
      },
      {
        name: g.name + ' bud',
        value: sight.charging ? 'Opening · ' + Math.round(m.light * 100) + '%'
          : !m.blowing ? 'Fan off' : !m.powered ? 'Waiting for light' : !sight.onMark ? 'Beam outside ring'
          : 'Steer ' + (sight.leafError > 0 ? 'right' : 'left'),
        level: m.light,
      },
    ];
  }
  if (mode === 'field' && p.chapter === 'cart') {
    const edge = rail.edge < 0 ? sidings(rail.node)[rail.choice] : rail.edge;
    const next = String.fromCharCode(65 + otherEnd(edge, rail.node));
    const remaining = Math.max(0, jointDistance(rail) - rail.travel),
      shoe = rail.edge >= 0 && !rail.spliced && remaining < 0.49;
    const warn = !rail.spliced && rail.edge >= 0 && remaining <= rail.speed ** 2 / (2 * brakeRate) + 0.7;
    return [
      shoe
        ? {
            name: 'Copper shoe',
            value: edge % 2 ? 'Right contact' : 'Left contact',
            level: (rail.wheel + 1) / 2,
            band: edge % 2 ? [0.78, 0.94] : [0.06, 0.22],
          }
        : {
            name: 'Points',
            value: String.fromCharCode(65 + rail.node) + ' → ' + next,
            level: rail.lit.toString(2).replace(/0/g, '').length / lines.length,
          },
      {
        name: rail.tripped ? 'Safety dogs' : rail.spliced ? 'Line live' : 'Brake',
        value: rail.tripped
          ? 'Release drive'
          : shoe
            ? 'At the stripe'
            : warn
              ? 'Brake now'
              : rail.edge < 0
                ? 'Ready'
                : rail.spliced
                  ? rail.speed.toFixed(1) + ' m/s'
                  : remaining.toFixed(1) + ' m to joint',
        level: rail.speed / 4.8,
        warn: rail.tripped || (warn && !shoe),
      },
    ];
  }
  if (mode === 'field' && p.chapter === 'shutter') {
    const here = intakes
      .map((v, i) => ({ v, i }))
      .filter(({ i }) => submerged(dive, i))
      .sort(
        (a, b) => Math.hypot(a.v.x - dive.x, a.v.y - dive.y) - Math.hypot(b.v.x - dive.x, b.v.y - dive.y),
      )[0]?.v;
    const target = dive.grip >= 0 ? intakes[dive.grip] : here;
    const dx = (target?.x ?? 0) - dive.x,
      dy = (target?.y ?? 1) - dive.y;
    const distance = Math.hypot(dx, dy);
    const arrows =
      (Math.abs(dx) > 1 ? (dx < 0 ? '←' : '→') : '') + (Math.abs(dy) > 1 ? (dy < 0 ? '↑' : '↓') : '');
    const span = Math.hypot(dive.bell - dive.x, dive.depth - dive.y);
    return [
      {
        name: target?.kind ?? 'Surface well',
        value:
          dive.grip >= 0
            ? 'Holding'
            : distance < 1.45
              ? 'Within reach'
              : arrows + ' ' + Math.round(distance) + ' m',
        level: dive.grip >= 0 ? 1 : 1 - Math.min(1, distance / 24),
      },
      {
        name: 'Air hose',
        value: span.toFixed(1) + ' / ' + dive.hose + ' m',
        level: span / dive.hose,
        band: [0.76, 1],
      },
    ];
  }
  if (mode === 'flight') {
    const m = d.field.moth,
      match = m.pollen === specimens[m.page],
      where =
        m.perched >= 0 ? species[m.perched].name : Math.hypot(m.x, m.z) < 2.2 ? 'Seed press' : 'Wing speed';
    return [
      {
        name: 'Impression',
        value: genotype(m.pollen) + '  /  ' + genotype(specimens[m.page] ?? 0),
        level: m.page / specimens.length,
      },
      {
        name: where,
        value: m.landed
          ? 'Claws settled'
          : m.speed > 1.05
            ? m.speed.toFixed(1) + ' m/s'
            : m.folded && (m.perched >= 0 || where === 'Seed press')
              ? 'Settling'
              : match
                ? 'Return to press'
                : 'Ready to perch',
        level: m.speed / 5.7,
        band: [0, 1.05 / 5.7],
      },
    ];
  }
  if (mode === 'fixed' && music.active) return;
  if (mode !== 'station') return;
  if (p.chapter === 'bridge') {
    if (!p.finale) {
      const tip = vineTip(p);
      return [
        {
          name: p.hooked ? 'Drawer' : 'Vine tip',
          value: p.hooked ? 'Reel back' : (tip.x + 4).toFixed(1) + ' m out',
          level: (tip.x + 4) / 7.6,
        },
        {
          name: p.hooked ? 'Drawer lift' : 'Growth angle',
          value: p.hooked ? p.drawerLift.toFixed(1) + ' m' : Math.round((p.angle * 180) / Math.PI) + '°',
          level: p.hooked ? 0.5 + p.drawerLift / 1.28 : 0.5 + p.angle / 2.24,
          warn: !!p.notice,
        },
      ];
    }
    if (p.sorting.round < 3) {
      const w = p.sorting;
      return [
        {
          name: 'Kernel',
          value: w.flight ? 'Falling' : 'Ready to drop',
          level: (w.kernel + 3.3) / 6.6,
          band: [0.43, 0.57],
        },
        {
          name: 'Husk basket',
          value: w.round === 1 ? 'Left' : 'Right',
          level: (w.chaff + 3.3) / 6.6,
          band: w.round === 1 ? [0, 0.19] : [0.81, 1],
        },
      ];
    }
    const b = p.packing,
      i = rackX.findIndex((x) => Math.abs(b.x - x) < 0.25);
    return [
      { name: 'Carriage', value: i < 0 ? 'Between racks' : 'Rack ' + (i + 1), level: (b.x + 2.75) / 5.5 },
      { name: 'Fork lift', value: b.height.toFixed(1) + ' m', level: b.height / 3.3, band: [2.28 / 3.3, 1] },
    ];
  }
  if (p.chapter === 'cart' && p.finale) {
    const r = p.run,
      desired = -Math.sin(r.distance * 0.115) * 0.86;
    return [
      {
        name: 'Load trim',
        value:
          Math.abs(r.weight - desired) < 0.22
            ? 'Balanced'
            : r.weight > desired
              ? 'Shift left'
              : 'Shift right',
        level: (r.weight + 1) / 2,
        band: [(desired + 0.8) / 2, (desired + 1.2) / 2],
      },
      {
        name: 'Brake shoe',
        value: r.stopped ? 'At the dock' : r.speed.toFixed(1) + ' m/s',
        level: r.heat,
        band: [0.87, 1],
        warn: r.heat > 0.8,
      },
    ];
  }
  if (p.chapter === 'cart') {
    return [
      {
        name: 'Hoist',
        value: (p.held ? 'Sling loaded · ' : 'Hook · ') + p.height.toFixed(1) + ' m',
        level: p.height / 3.35,
      },
      {
        name: 'Wagon',
        value: p.loaded + ' / 3 trays · ' + (Math.abs(p.velocity) > 0.15 ? 'rolling' : 'still'),
        level: p.loaded / 3,
      },
    ];
  }
  if (p.chapter === 'shutter' && p.finale) {
    const g = p.glass,
      path = cracks[g.pane];
    if (!path) return;
    const a = path[g.segment],
      b = path[g.segment + 1],
      x = a[0] + (b[0] - a[0]) * g.bead,
      y = a[1] + (b[1] - a[1]) * g.bead;
    const offset = (n: number, a: string, b: string) => (Math.abs(n) < 0.17 ? 'Aligned' : n > 0 ? a : b);
    return [
      {
        name: 'Traverse',
        value: offset(x - g.x, 'Move right', 'Move left'),
        level: (g.x + 3.25) / 6.5,
        band: [(x + 3.08) / 6.5, (x + 3.42) / 6.5],
      },
      {
        name: 'Nozzle lift',
        value: offset(y - g.y, 'Raise', 'Lower'),
        level: g.y / 4,
        band: [(y - 0.17) / 4, (y + 0.17) / 4],
      },
    ];
  }
  if (p.chapter === 'shutter') {
    return [
      {
        name: 'Tank levels',
        value: Math.round(p.left * 100) + '%  /  ' + Math.round(p.right * 100) + '%',
        level: (p.left + p.right) / 2,
        band: [0.81, 1],
      },
      {
        name: 'Line pressure',
        value: Math.round(p.pressure * 100) + '%',
        level: p.pressure,
        band: [0.82, 1],
        warn: p.pressure > 0.82,
      },
    ];
  }
}

export function instrumentPanel() {
  const gauges = ['seed', 'fan'].map((id) => {
    const root = document.getElementById(id + '-instrument')!;
    return {
      root,
      label: root.querySelector('span')!,
      value: root.querySelector('output')!,
      scale: root.querySelector('i')!,
      needle: root.querySelector('b')!,
    };
  });
  return (s: CampaignSession) => {
    const pair = readings(s);
    gauges.forEach((g, i) => {
      const r = pair?.[i];
      g.root.hidden = !r;
      if (!r) return;
      if (g.label.textContent !== r.name) g.label.textContent = r.name;
      if (g.value.textContent !== r.value) g.value.textContent = r.value;
      const clamp = (v: number) => Math.max(0, Math.min(1, v));
      g.needle.style.left = clamp(r.level) * 100 + '%';
      g.root.classList.toggle('meter', !r.band);
      const [start, end] = r.band || [0, r.level];
      g.scale.style.left = clamp(start) * 100 + '%';
      g.scale.style.width = (clamp(end) - clamp(start)) * 100 + '%';
      g.root.classList.toggle('warn', !!r.warn);
    });
  };
}
