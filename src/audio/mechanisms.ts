import { controlMode, type CampaignSession } from '../campaign/session.ts';
import { eighth } from '../campaign/shutter/carillon.ts';

type Channel = { id: string; side: number; gain?: number };
export function mechanismSounds() {
  let previousMode = '',
    last: Record<string, number> = {};
  return (s: CampaignSession, film: boolean): Channel[] => {
    const p = s.passage,
      d = p.district,
      { music, dive, rail } = d.field;
    const mode = controlMode(s, 0);
    const landing = s.chapter === 'shutter' && s.shutter.won && p.won && !s.travelling;
    const place = [s.chapter, d.stage, p.finale, landing ? 'landing' : mode, film].join('/');
    const result: Channel[] = [];
    const state: Record<string, number> = {};
    function change(key: string, value: number, up: string, side = -1, down = '', gain = 1) {
      state[key] = value;
      if (place !== previousMode || !(key in last) || last[key] === value) return;
      const id = value > last[key] ? up : down;
      if (id) result.push({ id, side, gain });
    }
    function rollingBrake(speed: number, eligible: boolean) {
      const old = last.wheelSpeed;
      state.wheelSpeed = speed;
      // Keep the brake engaged across unchanged network snapshots.
      const falling = old - speed > 0.012;
      const unchanged = Math.abs(speed - old) <= 0.012;
      const engaged = eligible && ((falling && old > 0.32) || (unchanged && speed > 0.12 && last.drag === 1));
      change('drag', Number(engaged), 'mech-cart-brake', 1, '', 0.58);
    }
    if (!film && !s.travelling && !landing) {
      if (s.chapter === 'bridge') {
        change('updraft', Number(s.state.lifting === true), 'dash', 1, '', 0.85);
      } else if (s.chapter === 'cart') {
        rollingBrake(s.cart.speed, s.cart.fanAboard && s.cart.pause === 0 && !s.cart.won);
        change('faultStop', Number(s.cart.pause > 0), 'rail-safety-dogs', 1, '', 0.76);
        change('through', s.cart.next, 'rail-points-lock', 0, '', 0.78);
      } else if (s.chapter === 'shutter') {
        change('brace', Number(s.shutter.bracing), 'mech-crank', 1, '', 0.55);
      }
    }
    // Securing the rooftop shutter starts the launch film in the same simulation frame.
    if (s.chapter === 'shutter') {
      state.shutterSeated = Number(s.shutter.secured);
      if (s.shutter.secured && last.shutterSeated === 0)
        result.push({ id: 'shutter-latch-seat', side: 0, gain: 1 });
    }
    if (landing && !film) {
      change('lifted', Number(s.delivery.phase !== 'pickup'), 'planter-lift', 0);
      change('placed', Number(s.delivery.phase === 'label' || s.delivery.phase === 'received'), 'planter-set', 0);
    }
    if (s.travelling && !film) {
      if (mode === 'flight') {
        const f = d.field.moth;
        change('sample', f.pollen, 'tool-seed-impact', 0, 'tool-seed-impact', 0.43);
        change('page', f.page, 'mech-drawer', -1, '', 0.65);
      } else if (mode === 'station' && p.chapter === 'bridge') {
        change('hook', Number(p.hooked), 'mech-couple', 0, '', 0.6);
        change('rack', p.packing.moves, 'mech-drawer', 0, '', 0.65);
        change('sort', p.sorting.round, 'mech-lever', 1, '', 0.52);
      } else if (mode === 'field' && s.chapter === 'cart') {
        const sameJunction = last.node === rail.node;
        state.node = rail.node;
        if (sameJunction) change('points', rail.choice, 'rail-points-lock', 0, 'rail-points-lock', 0.83);
        else state.points = rail.choice;
        const sameEdge = last.edge === rail.edge;
        state.edge = rail.edge;
        rollingBrake(rail.speed, sameEdge && rail.edge >= 0 && !rail.tripped);
        if (sameEdge) change('shoe', Number(rail.spliced), 'elec-splice', 0);
        else state.shoe = Number(rail.spliced);
        change('dogs', Number(rail.tripped), 'rail-safety-dogs', 1);
        change('line', rail.lit, 'elec-lamp-on', 1);
      } else if (mode === 'field' && s.chapter === 'shutter') {
        change('grip', dive.grip >= 0 ? 1 : 0, 'mech-couple', 0, '', 0.5);
        change('intake', dive.done, 'air-bubbles', 1);
      } else if (mode === 'fixed' && music.active) {
        if (music.time < 0) change('count', Math.floor(music.time / eighth), 'ui-move', -1, '', 0.28);
        change('miss', music.misses, 'cue-retry', -1, '', 0.4);
      } else if (mode === 'apparatus') {
        const { points, gears, coupler, locks, bells, iris } = d.room;
        if (s.chapter === 'bridge' && d.stage === 1) {
          const o = d.room.orchard;
          change('clip', o.cuts, 'mech-lever', 0, '', 0.43);
          change('catch', o.catches, 'cue-hold', 1, '', 0.5);
          change('pack', o.done, 'mech-drawer', 1, '', 0.54);
        } else if (s.chapter === 'bridge') {
          const f = d.room.ferry;
          change('sail', Number(f.blowing), 'tool-fan-start', 1, '', 0.38);
          change('wake', f.gate, 'water-slosh', 1, '', 0.35);
          change('dock', f.bank, 'mech-couple', 0, 'mech-couple', 0.5);
          change('cargo', f.held + 1, 'mech-drawer', 0, 'mech-drawer', 0.38);
        } else if (s.chapter === 'cart' && d.stage === 1) {
          change('points', Number(points.locked >= 0), 'rail-points-lock', 0, 'mech-lever', 0.8);
          rollingBrake(points.speed, points.hand && points.reset === 0);
          change('berth', points.done, 'mech-couple', 1, '', 0.66);
        } else if (s.chapter === 'cart' && d.stage === 3) {
          change('pin', Number(gears.pulled), 'mech-couple', 0, '', 0.65);
          change('lift', Math.floor(gears.height * 1.5), 'mech-crank', 1, 'mech-crank', 0.27);
        } else if (s.chapter === 'cart') {
          change('bellows', Number(coupler.forging), 'tool-fan-start', 0, '', 0.24);
          change('hammer', Number(coupler.blow > 0), 'mech-couple', 1, '', 0.72);
        } else if (d.stage === 1) {
          change('pour', Number(locks.flow > 0), 'water-pour', 1, '', 0.57);
        } else if (d.stage === 3) {
          const notes = ['bell-low-c4', 'bell-low-e4', 'bell-high-g4', 'bell-high-a4', 'bell-high-c5'];
          change(
            'note',
            Number(bells.wave > 0),
            notes[Math.max(0, bells.pitch)],
            bells.done === 3 ? 1 : 0,
            '',
            0.76,
          );
          change('damper', Number(bells.felt > 0), 'mech-lever', bells.done === 3 ? 0 : 1, '', 0.3);
        } else {
          change('land', iris.row, 'step-slate', 0, '', 0.55);
          change('latch', iris.done, 'shutter-latch-seat', 0, '', 0.87);
          change('focus', Number(iris.focus), 'mech-lever', 1, '', 0.22);
        }
        change('retry', d.errors, 'cue-retry', -1, '', 0.5);
      } else if (mode === 'roof') {
        d.people.forEach((r, i) => change('glass' + i, Object.keys(r.broken).length, 'glass-crack', i));
        change(
          'moves',
          d.moves,
          s.chapter === 'bridge' && d.stage === 3 ? 'cue-grow' : 'mech-gears',
          -1,
          '',
          0.48,
        );
      } else if (mode === 'station' && p.chapter === 'cart') {
        if (!p.finale) {
          change('grip', Number(p.held), 'mech-couple', 0, '', 0.74);
          change('loaded', p.loaded, 'mech-chain', 1);
        } else change('brake', Number(p.run.brake), 'mech-cart-brake', 1, '', 0.46);
      } else if (mode === 'station' && p.chapter === 'shutter') {
        if (p.finale) change('sealed', p.glass.pane, 'mech-slats', 0, '', 0.66);
        else {
          change('tank', p.checkpoint, 'water-slosh', 1);
          change('latched', Number(p.latched), 'mech-slats', 0);
        }
      }
    }
    previousMode = place;
    last = state;
    return result;
  };
}
