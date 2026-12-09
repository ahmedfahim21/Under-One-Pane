import { createHash, timingSafeEqual } from 'node:crypto';
import { countryNames, gameEvents, type DayReport, type GameEvent } from './analytics.ts';

const digest = (value: string) => createHash('sha256').update(value).digest();

// HTTP Basic auth with any user name; the password comes from STATS_PASSWORD.
export function statsAuthorized(header: string | undefined, password: string) {
  const match = header?.match(/^Basic ([A-Za-z0-9+/=]+)$/);
  if (!match) return false;
  const decoded = Buffer.from(match[1], 'base64').toString('utf8');
  const given = decoded.slice(decoded.indexOf(':') + 1);
  return decoded.includes(':') && timingSafeEqual(digest(given), digest(password));
}

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const eventLabels: Record<GameEvent, string> = {
  'local-start': 'Local games started',
  'local-chapter': 'Local chapters finished',
  'local-finish': 'Local campaigns finished',
  'room-private': 'Private rooms opened',
  'room-quick': 'Partner searches',
  'room-join': 'Room joins',
  'online-start': 'Online games started',
  'online-chapter': 'Online chapters finished',
  'online-finish': 'Online campaigns finished',
  'voice-join': 'Voice joins',
};

function totals(days: DayReport[], pick: (day: DayReport) => Record<string, number>) {
  const sum = new Map<string, number>();
  for (const day of days) for (const [key, count] of Object.entries(pick(day))) sum.set(key, (sum.get(key) ?? 0) + count);
  return [...sum].sort((a, b) => b[1] - a[1]);
}
const ranked = (title: string, rows: [string, number][], label: (key: string) => string) =>
  `<section><h2>${title}</h2>${rows.length ? `<table><tbody>${rows
    .map(([key, count]) => `<tr><td>${escape(label(key))}</td><td>${count}</td></tr>`)
    .join('')}</tbody></table>` : '<p>No visits yet.</p>'}</section>`;

export function statsPage(days: DayReport[], span: number) {
  const sum = (pick: (day: DayReport) => number) => days.reduce((total, day) => total + pick(day), 0);
  const daily = days
    .map((d) => `<tr><td>${d.day}</td><td>${d.pages.game.visitors}</td><td>${d.pages.game.views}</td><td>${d.pages.phone.visitors}</td><td>${d.events['local-start']}</td><td>${d.events['online-start']}</td><td>${d.events['local-finish'] + d.events['online-finish']}</td></tr>`)
    .join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Under One Pane · Stats</title><link rel="stylesheet" href="/ui/theme.css">
<style>body{margin:0;background:var(--ink-950);color:var(--paper);font:400 var(--text-md)/1.5 var(--sans)}main{max-width:62rem;margin:0 auto;padding:var(--space-6) var(--space-4)}
h1,h2{font-family:var(--serif);font-weight:400}h1{font-size:var(--text-3xl);margin:0 0 var(--space-2)}h2{font-size:var(--text-xl);margin:var(--space-6) 0 var(--space-2)}
p{color:var(--paper-2)}table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:.3rem .6rem .3rem 0;border-bottom:var(--rule) solid var(--line);font-variant-numeric:tabular-nums}
th{color:var(--muted);font-weight:400}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(16rem,1fr));gap:0 var(--space-6)}</style></head>
<body><main><h1>Last ${span} days</h1>
<p>${sum((d) => d.pages.game.visitors)} visitors on the game, ${sum((d) => d.pages.phone.visitors)} on the phone handoff, ${sum((d) => d.pages.game.views)} game page views. Visitors are counted once per day.</p>
<div class="grid">${ranked('Sources', totals(days, (d) => d.sources), (key) => key)}
${ranked('Countries', totals(days, (d) => d.countries), (key) => (key === 'unknown' ? 'Unknown' : countryNames[key] ?? key))}
<section><h2>Play</h2><table><tbody>${gameEvents.map((name) => `<tr><td>${eventLabels[name]}</td><td>${sum((d) => d.events[name])}</td></tr>`).join('')}</tbody></table></section></div>
<h2>By day</h2><table><thead><tr><th>Day (UTC)</th><th>Visitors</th><th>Views</th><th>Phone</th><th>Local starts</th><th>Online starts</th><th>Finishes</th></tr></thead><tbody>${daily}</tbody></table>
<p>Countries are approximate, from each browser's time zone. Addresses are never stored.</p></main></body></html>`;
}
