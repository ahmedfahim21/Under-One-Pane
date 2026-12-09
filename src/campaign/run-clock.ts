import type { Chapter } from './types.ts';
import type { Match } from './match.ts';

export const chapterOrder: readonly Chapter[] = ['bridge', 'cart', 'shutter'];
// One clock for a whole campaign. Films, pauses and the end-of-chapter card are off the clock.
// A chapter's time runs from first entering it until it is won, restarts included, so the
// chapter times add up to the campaign time.
export type RunClock = {
  runId: string;
  ms: number;
  chapter: Chapter;
  chapterStart: number;
  chapters: Partial<Record<Chapter, number>>;
  finished?: number;
};
export type RunMark = { chapter: Chapter; ms: number; campaign?: number };

export function newRunClock(runId: string): RunClock {
  return { runId, ms: 0, chapter: 'bridge', chapterStart: 0, chapters: {} };
}

export function chapterWon(match: Pick<Match, 'session'>) {
  const s = match.session;
  return s.passage.won && (s.chapter === 'bridge' ? s.state.won : s.chapter === 'cart' ? s.cart.won : s.delivery.phase === 'received');
}

// Call once before each simulation step. It returns whether that step counts toward the clock.
export function clockRunning(clock: RunClock, match: Pick<Match, 'session' | 'reel' | 'rideFilm'>) {
  if (clock.chapter !== match.session.chapter) {
    clock.chapter = match.session.chapter;
    clock.chapterStart = clock.ms;
  }
  return !match.reel && !match.rideFilm && !chapterWon(match) && clock.finished === undefined;
}

// Call once after each simulation step with the time that step covered. It returns the chapter
// (and, on the last chapter, the campaign) the step completed, once per run.
export function advanceRun(clock: RunClock, match: Pick<Match, 'session'>, counted: boolean, stepMs: number): RunMark | null {
  if (counted) clock.ms += stepMs;
  const chapter = match.session.chapter;
  if (!chapterWon(match) || clock.chapters[chapter] !== undefined || clock.chapter !== chapter) return null;
  const ms = Math.round(clock.ms - clock.chapterStart);
  clock.chapters[chapter] = ms;
  if (chapter !== 'shutter') return { chapter, ms };
  clock.finished = Math.round(clock.ms);
  return { chapter, ms, campaign: clock.finished };
}

export function clockTime(ms: number) {
  const tenths = Math.floor(ms / 100);
  return Math.floor(tenths / 600) + ':' + String(Math.floor(tenths / 10) % 60).padStart(2, '0') + '.' + (tenths % 10);
}
