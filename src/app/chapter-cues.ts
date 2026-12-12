import { crossingBend } from '../campaign/bridge/crossing.ts';
import type { CampaignSession } from '../campaign/session.ts';
import type { Chapter } from '../campaign/types.ts';

// What a frame of chapter play needs to remember to notice progress.
export function chapterMoment(s: Pick<CampaignSession, 'state' | 'cart' | 'shutter'>, chapter: Chapter) {
  return {
    growth: s.state.growth,
    lowered: s.state.bend >= crossingBend,
    latched: s.state.latched,
    bumpers: s.cart.planted.filter(Boolean).length,
    crossings: s.cart.next,
    retrying: s.cart.pause > 0,
    footholds: s.shutter.grown,
    secured: s.shutter.secured,
    won: (chapter === 'bridge' ? s.state : chapter === 'cart' ? s.cart : s.shutter).won,
  };
}
export type ChapterMoment = ReturnType<typeof chapterMoment>;

// The cues one frame of chapter play earned, in the order they sound.
export function chapterCues(chapter: Chapter, was: ChapterMoment, now: ChapterMoment) {
  const cues: ('grow' | 'hold' | 'checkpoint' | 'retry' | 'secure' | 'finish')[] = [];
  if (
    (chapter === 'bridge' && now.growth > 0 && was.growth === 0) ||
    (chapter === 'cart' && now.bumpers > was.bumpers) ||
    (chapter === 'shutter' && now.footholds > was.footholds)
  )
    cues.push('grow');
  if (chapter === 'bridge' && !was.lowered && now.lowered) cues.push('hold');
  if (chapter === 'cart' && now.crossings > was.crossings) cues.push('checkpoint');
  if (chapter === 'cart' && !was.retrying && now.retrying) cues.push('retry');
  if ((chapter === 'bridge' && !was.latched && now.latched) || (chapter === 'shutter' && !was.secured && now.secured))
    cues.push('secure');
  if (!was.won && now.won) cues.push('finish');
  return cues;
}
