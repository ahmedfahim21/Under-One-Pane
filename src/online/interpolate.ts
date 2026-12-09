import type { CampaignSession } from '../campaign/session.ts';

// Only interpolate visible poses. Contacts, buttons, and puzzle decisions always use the newest server tick.
export function renderPoses(
  before: CampaignSession | undefined,
  now: CampaignSession,
  t: number,
): CampaignSession {
  if (!before || t >= 1 || before.chapter !== now.chapter || before.travelling !== now.travelling) return now;
  const mix = (a: number, b: number) => a + (b - a) * Math.max(0, t);
  if (now.travelling) {
    const district = now.passage.district,
      previous = before.passage.district;
    if (previous.stage !== district.stage || district.stage >= 7) return now;
    const people = district.people.map((p, i) => {
      const q = previous.people[i];
      return p.falls !== q.falls ? p : { ...p, x: mix(q.x, p.x), y: mix(q.y, p.y), z: mix(q.z, p.z) };
    });
    return { ...now, passage: { ...now.passage, district: { ...district, people } } };
  }
  const chapter = now.chapter === 'bridge' ? 'state' : now.chapter;
  const former = before[chapter],
    current = now[chapter];
  const pose = (side: 'seed' | 'fan') => {
    const p = current[side],
      q = former[side];
    return p.rescues !== q.rescues || Math.hypot(p.x - q.x, p.z - q.z) > 1.5
      ? p
      : { ...p, x: mix(q.x, p.x), y: mix(q.y, p.y), z: mix(q.z, p.z) };
  };
  return { ...now, [chapter]: { ...current, seed: pose('seed'), fan: pose('fan') } };
}
