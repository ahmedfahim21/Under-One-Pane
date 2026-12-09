import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Standing } from '../src/online/protocol.ts';

export function openLeaderboard(path: string) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`CREATE TABLE IF NOT EXISTS finishes (
    runId TEXT PRIMARY KEY, team TEXT NOT NULL, timeMs INTEGER NOT NULL CHECK (timeMs > 0)
  );
  CREATE INDEX IF NOT EXISTS finishTimes ON finishes (timeMs);`);
  const add = db.prepare('INSERT INTO finishes (runId, team, timeMs) VALUES (?, ?, ?) ON CONFLICT(runId) DO NOTHING');
  const top = db.prepare('SELECT rank() OVER (ORDER BY timeMs) AS place, team, timeMs FROM finishes ORDER BY timeMs, rowid LIMIT 10');
  const result = db.prepare(`SELECT (SELECT COUNT(*) + 1 FROM finishes f WHERE f.timeMs < mine.timeMs) AS place,
    team, timeMs FROM finishes mine WHERE runId = ?`);
  return {
    top: () => top.all().map(row => ({ ...row }) as Standing),
    finish(runId: string, team: string, ticks: number) {
      add.run(runId, team, Math.round(ticks * 1000 / 30));
      const row = result.get(runId);
      if (!row) throw new Error('Could not read the recorded team finish');
      return { ...row } as Standing;
    },
    close: () => db.close(),
  };
}
