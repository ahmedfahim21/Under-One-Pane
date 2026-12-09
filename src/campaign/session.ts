import { newDelivery } from './shutter/delivery.ts';
import { isRoom } from './rooftops/machine-room.ts';
import { expeditionActive, work } from './rooftops/traversal.ts';
import { newPuzzle } from './bridge/crossing.ts';
import { newCartRun } from './freight/railway.ts';
import { newShutterRun } from './shutter/footholds.ts';
import type { Chapter } from './types.ts';
import { newPassage } from './workshop-state.ts';

export function newSession() {
  return {
    chapter: 'bridge' as Chapter,
    state: newPuzzle(),
    cart: newCartRun(),
    shutter: newShutterRun(),
    delivery: newDelivery(),
    passage: newPassage('bridge'),
    travelling: false,
  };
}
export type CampaignSession = ReturnType<typeof newSession>;

export function restartChapter(s: CampaignSession, chapter = s.chapter): CampaignSession {
  const next = { ...s, chapter, passage: newPassage(chapter), travelling: false };
  if (chapter === 'bridge') next.state = newPuzzle();
  else if (chapter === 'cart') next.cart = newCartRun();
  else {
    next.shutter = newShutterRun();
    next.delivery = newDelivery();
  }
  return next;
}
export function nextChapter(s: CampaignSession): CampaignSession {
  const approach = s.chapter === 'bridge' ? s.state : s.chapter === 'cart' ? s.cart : s.shutter;
  if (!s.passage.won || !approach.won) return s;
  if (s.chapter === 'shutter') return s.delivery.phase === 'received' ? newSession() : s;
  return restartChapter(s, s.chapter === 'bridge' ? 'cart' : 'shutter');
}

export function controlMode(session: CampaignSession, seat: number) {
  if (!session.travelling) {
    if (session.chapter === 'cart' && (seat === 0 ? session.cart.seedAboard : session.cart.fanAboard))
      return 'vehicle';
    return 'walk';
  }
  const { district, finale } = session.passage;
  if (!expeditionActive(district, finale)) return 'station';
  if (isRoom(work(session.chapter, district.stage)?.kind)) return 'apparatus';
  if (district.stage !== 7) return 'roof';
  if (district.field.music.active) return 'fixed';
  if (session.chapter === 'bridge') return 'flight';
  return 'field';
}
export type ControlMode = ReturnType<typeof controlMode>;
