import { chapterOrder, type RunClock } from '../campaign/run-clock.ts';

const runKey = 'stormglass.run.v1';
const teamKey = 'stormglass.team.v1';
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

// The local run clock is saved next to the checkpoint so Continue resumes the same timed run.
export function runStore(storage: () => Store = () => localStorage) {
  function write(key: string, value: string) {
    try {
      storage().setItem(key, value);
    } catch (error) {
      console.warn('Under One Pane could not save ' + key, error);
    }
  }
  return {
    read(): RunClock | null {
      let raw: string | null;
      try {
        raw = storage().getItem(runKey);
      } catch (error) {
        console.warn('Under One Pane could not read the run clock', error);
        return null;
      }
      if (!raw) return null;
      const run = JSON.parse(raw) as RunClock;
      const valid =
        typeof run.runId === 'string' && /^[0-9a-f-]{36}$/.test(run.runId) &&
        Number.isFinite(run.ms) && run.ms >= 0 && Number.isFinite(run.chapterStart) &&
        chapterOrder.includes(run.chapter) && typeof run.chapters === 'object' && run.chapters !== null;
      if (!valid) throw new Error('Unrecognized Under One Pane run clock');
      return run;
    },
    save: (run: RunClock) => write(runKey, JSON.stringify(run)),
    team() {
      try {
        return storage().getItem(teamKey) ?? '';
      } catch (error) {
        console.warn('Under One Pane could not read the team name', error);
        return '';
      }
    },
    saveTeam: (name: string) => write(teamKey, name),
  };
}
