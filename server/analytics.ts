import { createHash, randomBytes } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import places from './zone-countries.json' with { type: 'json' };

export const gameEvents = [
  'local-start', 'local-chapter', 'local-finish',
  'room-private', 'room-quick', 'room-join', 'online-start', 'online-chapter', 'online-finish', 'voice-join',
] as const;
export type GameEvent = (typeof gameEvents)[number];
// Only these can be reported by a browser; the rest are counted by the room server.
export const browserEvents: ReadonlySet<string> = new Set<GameEvent>(['local-start', 'local-chapter', 'local-finish']);
export type Page = 'game' | 'phone';
export type DayReport = {
  day: string;
  pages: Record<Page, { views: number; visitors: number }>;
  events: Record<GameEvent, number>;
  sources: Record<string, number>;
  countries: Record<string, number>;
};
export type VisitContext = { referrer?: string; campaign?: string; timeZone?: string; host?: string };
const zones: Record<string, string> = places.zones;
export const countryNames: Record<string, string> = places.countries;

// Where a visit came from: a campaign tag if present, else the referring site's hostname, else direct.
export function visitSource({ referrer, campaign, host }: VisitContext) {
  const tag = campaign?.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 40);
  if (tag) return 'utm:' + tag;
  if (!referrer) return 'direct';
  let from: URL;
  try {
    from = new URL(referrer);
  } catch {
    return 'unknown';
  }
  if (!/^https?:$/.test(from.protocol)) return 'unknown';
  const site = from.hostname.toLowerCase().replace(/^www\./, '');
  return host && site === host.toLowerCase().replace(/^www\./, '').replace(/:\d+$/, '') ? 'direct' : site.slice(0, 80);
}
// The browser's time zone gives an approximate country without looking up the address.
export const visitCountry = (timeZone?: string) => (timeZone && Object.hasOwn(zones, timeZone) ? zones[timeZone] : 'unknown');

const automated = /bot|crawl|spider|slurp|curl|wget|python|go-http|java\/|headless|monitor|preview|scan|fetch/i;

// Cookieless counts. A visitor is a hash of the address and browser with a salt that changes daily
// and is never written down, so visitors cannot be followed across days. Addresses are not stored.
export function openAnalytics(db: DatabaseSync, now = () => new Date()) {
  db.exec(`CREATE TABLE IF NOT EXISTS visitDays (
    day TEXT NOT NULL, page TEXT NOT NULL, views INTEGER NOT NULL DEFAULT 0, visitors INTEGER, PRIMARY KEY (day, page)
  );
  CREATE TABLE IF NOT EXISTS visitors (day TEXT NOT NULL, page TEXT NOT NULL, visitor TEXT NOT NULL, PRIMARY KEY (day, page, visitor));
  CREATE TABLE IF NOT EXISTS sourceDays (day TEXT NOT NULL, source TEXT NOT NULL, visitors INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, source));
  CREATE TABLE IF NOT EXISTS countryDays (day TEXT NOT NULL, country TEXT NOT NULL, visitors INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, country));
  CREATE TABLE IF NOT EXISTS eventDays (day TEXT NOT NULL, name TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, name));`);
  const view = db.prepare(`INSERT INTO visitDays (day, page, views) VALUES (?, ?, 1)
    ON CONFLICT(day, page) DO UPDATE SET views = views + 1`);
  const visitor = db.prepare('INSERT INTO visitors (day, page, visitor) VALUES (?, ?, ?) ON CONFLICT DO NOTHING');
  const source = db.prepare(`INSERT INTO sourceDays (day, source, visitors) VALUES (?, ?, 1)
    ON CONFLICT(day, source) DO UPDATE SET visitors = visitors + 1`);
  const country = db.prepare(`INSERT INTO countryDays (day, country, visitors) VALUES (?, ?, 1)
    ON CONFLICT(day, country) DO UPDATE SET visitors = visitors + 1`);
  const settle = db.prepare(`UPDATE visitDays SET visitors =
    (SELECT COUNT(*) FROM visitors v WHERE v.day = visitDays.day AND v.page = visitDays.page) WHERE day < ? AND visitors IS NULL`);
  const purge = db.prepare('DELETE FROM visitors WHERE day < ?');
  const event = db.prepare(`INSERT INTO eventDays (day, name, count) VALUES (?, ?, 1)
    ON CONFLICT(day, name) DO UPDATE SET count = count + 1`);
  const visitRows = db.prepare(`SELECT d.day, d.page, d.views,
    COALESCE(d.visitors, (SELECT COUNT(*) FROM visitors v WHERE v.day = d.day AND v.page = d.page)) AS visitors
    FROM visitDays d WHERE d.day >= ? ORDER BY d.day DESC`);
  const eventRows = db.prepare('SELECT day, name, count FROM eventDays WHERE day >= ? ORDER BY day DESC');
  const sourceRows = db.prepare('SELECT day, source, visitors FROM sourceDays WHERE day >= ?');
  const countryRows = db.prepare('SELECT day, country, visitors FROM countryDays WHERE day >= ?');
  const today = () => now().toISOString().slice(0, 10);
  let salt = { day: '', value: Buffer.alloc(0) };

  return {
    visit(page: Page, address: string, agent: string, context: VisitContext = {}) {
      if (!agent || automated.test(agent)) return false;
      const day = today();
      if (salt.day !== day) {
        // Settle earlier days' unique counts, then drop their hashes along with the old salt.
        settle.run(day);
        purge.run(day);
        salt = { day, value: randomBytes(32) };
      }
      view.run(day, page);
      const id = createHash('sha256').update(salt.value).update(address + '\0' + agent).digest('hex').slice(0, 32);
      // Source and country count each visitor once a day, on their first page of the day.
      if (visitor.run(day, page, id).changes > 0) {
        source.run(day, visitSource(context));
        country.run(day, visitCountry(context.timeZone));
      }
      return true;
    },
    event(name: GameEvent) {
      event.run(today(), name);
    },
    report(days: number): DayReport[] {
      const from = new Date(now().getTime() - (days - 1) * 86400000).toISOString().slice(0, 10);
      const byDay = new Map<string, DayReport>();
      const at = (day: string) => {
        let entry = byDay.get(day);
        if (!entry) {
          entry = {
            day,
            pages: { game: { views: 0, visitors: 0 }, phone: { views: 0, visitors: 0 } },
            events: Object.fromEntries(gameEvents.map((name) => [name, 0])) as Record<GameEvent, number>,
            sources: {},
            countries: {},
          };
          byDay.set(day, entry);
        }
        return entry;
      };
      for (const row of visitRows.all(from) as { day: string; page: Page; views: number; visitors: number }[]) {
        at(row.day).pages[row.page] = { views: row.views, visitors: row.visitors };
      }
      for (const row of eventRows.all(from) as { day: string; name: GameEvent; count: number }[]) at(row.day).events[row.name] = row.count;
      for (const row of sourceRows.all(from) as { day: string; source: string; visitors: number }[]) at(row.day).sources[row.source] = row.visitors;
      for (const row of countryRows.all(from) as { day: string; country: string; visitors: number }[]) at(row.day).countries[row.country] = row.visitors;
      return [...byDay.values()].sort((a, b) => b.day.localeCompare(a.day));
    },
  };
}
export type Analytics = ReturnType<typeof openAnalytics>;
