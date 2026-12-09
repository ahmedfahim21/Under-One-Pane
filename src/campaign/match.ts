import { deliver } from './shutter/delivery.ts';
import { fieldScene, fieldDuration, type JourneyFilm } from './expeditions/field-scenes.ts';
import { newSession, restartChapter, nextChapter } from './session.ts';
import { step } from './bridge/crossing.ts';
import { stepCart } from './freight/railway.ts';
import { stepShutter } from './shutter/footholds.ts';
import { stepPassage } from './workshop.ts';
import { filmDuration, followingReel, type Reel } from './films.ts';
import type { Control } from '../core/player.ts';

export function newMatch() {
  return {
    session: newSession(),
    reel: 'bridge' as Reel | null,
    filmTime: 0,
    rideFilm: null as JourneyFilm | null,
    rideFilmTime: 0,
  };
}
export type Match = ReturnType<typeof newMatch>;
export function finishFilm(m: Match) {
  if (m.rideFilm === 'arrival') m.session.travelling = false;
  m.reel = m.reel && followingReel(m.reel);
  m.rideFilm = null;
  m.rideFilmTime = m.filmTime = 0;
}
export function chapterCommand(m: Match, command: 'restart' | 'next') {
  if (command === 'next' && (m.reel || m.rideFilm)) return;
  const s = command === 'restart' ? restartChapter(m.session) : nextChapter(m.session);
  if (s === m.session) return;
  finishFilm(m);
  m.session = s;
  m.reel = s.chapter;
}
export function tickMatch(m: Match, a: Control, b: Control, dt: number) {
  const s = m.session;
  if (m.reel) {
    if ((m.filmTime += dt) >= filmDuration(m.reel)) finishFilm(m);
  } else if (m.rideFilm) {
    const scene = fieldScene(m.rideFilm, s.chapter);
    if ((m.rideFilmTime += dt) >= (scene ? fieldDuration(scene) : 4.8)) finishFilm(m);
  } else if (s.travelling) {
    const district = s.passage.district,
      stage = district.stage,
      music = district.field.music.active;
    stepPassage(s.passage, a, b, dt);
    if (s.passage.won) m.rideFilm = 'arrival';
    else if (s.chapter === 'bridge' && stage === 1 && district.stage === 2) m.rideFilm = 'drawers';
    else if (stage !== 7 && district.stage === 7)
      m.rideFilm = s.chapter === 'bridge' ? 'lamplight' : s.chapter === 'cart' ? 'inspection' : 'soundings';
    else if (!music && district.field.music.active) m.rideFilm = 'belfry';
  } else {
    if (s.chapter === 'bridge') step(s.state, a, b, dt);
    else if (s.chapter === 'cart') stepCart(s.cart, a, b, dt);
    else {
      if (s.shutter.won && s.passage.won) {
        const old = s.delivery.phase;
        deliver(s.delivery, a, b, Math.min(dt, 0.05));
        if (old !== 'received' && s.delivery.phase === 'received') m.reel = 'dawn';
      } else stepShutter(s.shutter, a, b, dt);
    }
    if (
      !s.passage.won &&
      (s.chapter === 'bridge'
        ? s.state.won
        : s.chapter === 'cart'
          ? s.cart.seedAboard && !s.cart.mounts[0].leg
          : s.shutter.secured)
    ) {
      s.travelling = true;
      m.rideFilm = 'launch';
    }
  }
}
