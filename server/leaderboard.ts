import type { DatabaseSync } from 'node:sqlite';
import type { Board, Boards, BoardMode, Standing } from '../src/online/protocol.ts';
import type { Chapter } from '../src/campaign/types.ts';

const chapterIds: readonly Chapter[] = ['bridge', 'cart', 'shutter'];

// Online times come from the room server. Local times are reported by the browser and kept
// on their own board, so they never rank against server-timed runs.
export function openLeaderboard(db: DatabaseSync) {
  db.exec(`CREATE TABLE IF NOT EXISTS finishes (
    runId TEXT PRIMARY KEY, team TEXT NOT NULL, timeMs INTEGER NOT NULL CHECK (timeMs > 0)
  );
  CREATE INDEX IF NOT EXISTS finishTimes ON finishes (timeMs);
  CREATE TABLE IF NOT EXISTS chapterTimes (
    runId TEXT NOT NULL, chapter TEXT NOT NULL, mode TEXT NOT NULL, team TEXT NOT NULL,
    timeMs INTEGER NOT NULL CHECK (timeMs > 0), PRIMARY KEY (runId, chapter)
  );
  CREATE INDEX IF NOT EXISTS chapterRanks ON chapterTimes (mode, chapter, timeMs);`);
  const columns = db.prepare('PRAGMA table_info(finishes)').all() as { name: string }[];
  // Boards before local play held online finishes only.
  if (!columns.some((column) => column.name === 'mode')) db.exec("ALTER TABLE finishes ADD COLUMN mode TEXT NOT NULL DEFAULT 'online'");
  db.exec('CREATE INDEX IF NOT EXISTS finishRanks ON finishes (mode, timeMs)');

  const addFinish = db.prepare('INSERT INTO finishes (runId, team, timeMs, mode) VALUES (?, ?, ?, ?) ON CONFLICT(runId) DO NOTHING');
  const finishPlace = db.prepare(`SELECT (SELECT COUNT(*) + 1 FROM finishes f WHERE f.mode = mine.mode AND f.timeMs < mine.timeMs) AS place,
    team, timeMs FROM finishes mine WHERE runId = ? AND mode = ?`);
  const topFinishes = db.prepare(`SELECT rank() OVER (ORDER BY timeMs) AS place, team, timeMs FROM finishes
    WHERE mode = ? ORDER BY timeMs, rowid LIMIT 10`);
  const addChapter = db.prepare(`INSERT INTO chapterTimes (runId, chapter, mode, team, timeMs) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(runId, chapter) DO NOTHING`);
  const chapterPlace = db.prepare(`SELECT (SELECT COUNT(*) + 1 FROM chapterTimes c
    WHERE c.mode = mine.mode AND c.chapter = mine.chapter AND c.timeMs < mine.timeMs) AS place, team, timeMs
    FROM chapterTimes mine WHERE runId = ? AND chapter = ? AND mode = ?`);
  const topChapter = db.prepare(`SELECT rank() OVER (ORDER BY timeMs) AS place, team, timeMs FROM chapterTimes
    WHERE mode = ? AND chapter = ? ORDER BY timeMs, rowid LIMIT 10`);
  const rows = (list: unknown[]) => list.map((row) => ({ ...(row as Standing) }));
  const placed = (row: unknown, what: string) => {
    if (!row) throw new Error('Could not read the recorded ' + what);
    return { ...(row as Standing) };
  };
  const board = (mode: BoardMode): Board => ({
    overall: rows(topFinishes.all(mode)),
    ...(Object.fromEntries(chapterIds.map((chapter) => [chapter, rows(topChapter.all(mode, chapter))])) as Record<Chapter, Standing[]>),
  });

  return {
    // A run is recorded once. A repeat report returns the first result unchanged.
    finish(runId: string, team: string, timeMs: number, mode: BoardMode = 'online') {
      addFinish.run(runId, team, Math.round(timeMs), mode);
      return placed(finishPlace.get(runId, mode), 'team finish');
    },
    chapter(runId: string, chapter: Chapter, team: string, timeMs: number, mode: BoardMode = 'online') {
      addChapter.run(runId, chapter, mode, team, Math.round(timeMs));
      return placed(chapterPlace.get(runId, chapter, mode), 'chapter time');
    },
    boards: (): Boards => ({ online: board('online'), local: board('local') }),
  };
}
export type Leaderboard = ReturnType<typeof openLeaderboard>;
