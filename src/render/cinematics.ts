import * as T from 'three';
import { reels, type Reel } from '../campaign/films.ts';
export { filmDuration, type Reel } from '../campaign/films.ts';
export function frameFilm(reel: Reel, time: number, camera: T.PerspectiveCamera) {
  let elapsed = time;
  let shot = reels[reel][reels[reel].length - 1];
  for (const next of reels[reel]) {
    shot = next;
    if (elapsed < next.duration) break;
    elapsed -= next.duration;
  }
  const t = T.MathUtils.smoothstep(elapsed / shot.duration, 0, 1);
  camera.position.fromArray(shot.from).lerp(new T.Vector3(...shot.to), t);
  camera.lookAt(...shot.subject);
  return { line: shot.line, elapsed };
}
