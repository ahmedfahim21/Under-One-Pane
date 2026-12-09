import type { District } from './work-orders.ts';
type Course = { name: string; line: string; spans: [string, string]; profile: string };
const section = (name: string, line: string, a: string, b: string, profile: string): Course => ({
  name,
  line,
  spans: [a, b],
  profile,
});
/* Each bar is a roof with a permanent belay. Letters lay out individual spans:
   stone, high/low partner-operated deck, spring, shuttle, brittle glass and lift. */
export const courses: Record<District, Course[]> = {
  bridge: [
    section(
      'The espalier walk',
      'The cold frames are still folded. Work the runners from the opposite walk.',
      '..h.s|m.h.l|s..hv|.l.bm|h.s.h|v.b..',
      's..l.|.ml.s|h.s..|b.hm.|.v.lb|s.h..',
      '012210',
    ),
    section(
      'Crow flight',
      'The old pear tree split in the storm. Its spring shoots reach the upper branches.',
      's.hsm|.vbh.|sh..s|l.mvs|s.hb.|m.ls.',
      '.vh.s|s.blm|.shvs|b.m.h|sh.ls|.vmb.',
      '023431',
    ),
    section(
      'The net loft',
      'The drying nets give underfoot. Use the brass landings to set up the next jump.',
      'b.mb.|s.bhm|.bbvl|h.bsm|bl..v|ms.b.',
      'mb.sv|.lbb.|sm.hb|b.v.b|ls.mb|bhs..',
      '132420',
    ),
    section(
      'The last pollinator',
      'Bring the colony back over the chimneys. The green sails carry you above the roofline.',
      'vsh.m|.hbls|sv.mh|b.sml|hs.bv|.mhs.',
      'h.vsb|lm.h.|s.bvs|hms.b|v.lsh|m.sb.',
      '023521',
    ),
  ],
  cart: [
    section(
      'The semaphore roofs',
      'Follow the old signal cable. Nell and Ivo can work the points across the cutting.',
      '.h.m.|s.lbv|m.h.s|v.mb.|.s.hv|ml.s.',
      'm..l.|vsm..|.bl.h|m.svl|h.m..|sv.b.',
      '012310',
    ),
    section(
      'The traveling gantry',
      'The traveling shoes run on short rails. Catch their motion and carry it into the next jump.',
      'm.mvh|s.mm.|hvm.s|.lmmv|ms.h.|vm..s',
      '.mmvl|m.smh|.vml.|msm.v|.hms.|sv.mm',
      '132321',
    ),
    section(
      'The winding stair',
      'Follow the winding drum up the works. The return arm lifts the other walk.',
      'v.hs.|svmbv|h..sv|ml.vh|s.bmv|.vh.s',
      's.vlm|.vsh.|mv.sv|hsv.m|.vmls|v.s.b',
      '024542',
    ),
    section(
      'The broken viaduct',
      'Cross the remaining counterbalanced spans to catch the freight line.',
      'bmh.s|v.lmb|s.hmv|ms.bh|lvsm.|b.hm.',
      's.vlb|mb.hv|.sbml|v.ms.|bhv.m|s.lb.',
      '213421',
    ),
  ],
  shutter: [
    section(
      'The rain collector',
      'Walk the overflow gutters. The spillways lift when the other gardener catches the rain.',
      '.vl.s|h.mvb|s.l.v|bvh.m|.sv.l|m.v..',
      'h.sv.|m.l.b|v.hs.|sm.vl|b.hmv|.s.v.',
      '013210',
    ),
    section(
      'The ringing gallery',
      'The bell cradles move on their stays. Cross the tips before they swing away.',
      'm.hs.|sv.mh|m.bvs|l.ms.|vsh.m|b.vs.',
      's.mvl|.hm.s|vsm.b|m.slv|.bm.h|sv.m.',
      '123432',
    ),
    section(
      'The icehouse',
      'Hairline fractures run through the awnings. Jump as soon as you take their weight.',
      'b.bsv|hb.mb|v.sbb|.mbhl|sv.bb|mb.s.',
      'sbb.h|m.vbs|bh.mb|sv.b.|bb.mv|.lhs.',
      '023431',
    ),
    section(
      'The lantern crown',
      'Make the final climb on the storm vanes, above the glass you came to save.',
      'v.hsm|sb.vh|m.vsl|hbvs.|sm.hv|.vbs.',
      's.vhl|m.vsb|vh.ms|.vbsh|hsv.m|sv.m.',
      '024653',
    ),
  ],
};
