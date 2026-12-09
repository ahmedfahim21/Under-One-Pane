import { isRoom } from '../../src/campaign/rooftops/machine-room.ts';
import { machinePilot } from './machine-pilot.mjs';
import { grafts } from '../../src/campaign/rooftops/heliostat.ts';
import { fieldPilot } from './field-pilot.mjs';
import { decks, work } from '../../src/campaign/rooftops/traversal.ts';
export function roofPilot(e, chapter, expert = true) {
  if (e.stage === 7) return fieldPilot(e.field, chapter);
  const job = work(chapter, e.stage);
  if (isRoom(job?.kind)) return machinePilot(e.room, job.kind);
  const mirror = job?.kind === 'prism';
  const lists = [decks(chapter, e.stage, 0), decks(chapter, e.stage, 1)];
  const inputs = e.people.map((p, i) => {
    const list = lists[i],
      target = mirror ? e.mirror.grown * 2 : list.length - 1;
    const there = p.ground === target;
    if (mirror && there && grafts[e.mirror.grown]) {
      const g = grafts[e.mirror.grown],
        diff = i ? g.bend - e.mirror.wind : g.beam - e.mirror.aim;
      return { x: Math.abs(diff) > 0.035 ? Math.sign(diff) : 0, z: 0, jump: false, action: true };
    }
    const dx = list[target].x - p.x,
      dir = Math.sign(dx);
    const near = p.ground >= 0 ? list[p.ground] : null;
    const edge = near && near.w - (p.x - near.x) * dir < 0.35;
    const dest = list[Math.max(0, Math.min(list.length - 1, p.launch + dir))];
    const needBoost = p.y < dest.y + 0.6 && ((dest.x - p.x) * dir > dest.w - 0.08 || p.y < dest.y + 0.1);
    const jump = !there && !p.jumpHeld && (p.ground >= 0 ? edge : !p.airJump && p.vy < 1.15 && needBoost);
    // Dash on departure and on clear mid-air approaches. Release ahead of the plate.
    const dash = expert && !there && !!jump && !!near && (dest.x - p.x) * dir > 2.55;
    return {
      dash,
      x: there || (p.ground < 0 && (p.x - dest.x) * dir > 0.24) ? 0 : dir,
      z: 0,
      jump: !!jump,
      action: false,
    };
  });
  if (!job)
    for (let i = 0; i < 2; i++) {
      const other = 1 - i,
        p = e.people[other],
        list = lists[other];
      const idx =
        p.ground < 0
          ? Math.min(list.length - 1, p.launch + 1)
          : ['h', 'l'].includes(list[p.ground].kind)
            ? p.ground
            : Math.min(list.length - 1, p.ground + 1);
      const k = list[idx].kind;
      inputs[i].action = k !== 'v';
      inputs[i].z = inputs[i].action ? (k === 'l' ? 1 : -1) : 0;
    }
  return inputs;
}
