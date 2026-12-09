// Regenerates server/zone-countries.json from the system tz database (public domain):
// node scripts/zone-countries.mjs [/usr/share/zoneinfo]
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] || '/usr/share/zoneinfo';
const rows = (file) => readFileSync(join(dir, file), 'utf8').split('\n').filter((line) => line && !line.startsWith('#'));
const zones = {};
for (const line of rows('zone.tab')) {
  const [country, , zone] = line.split('\t');
  zones[zone] = country;
}
// Browsers often report older names such as Asia/Calcutta, which tzdata keeps as links.
for (const line of rows('tzdata.zi')) {
  const [kind, target, alias] = line.split(' ');
  if (kind === 'L' && zones[target] && !zones[alias]) zones[alias] = zones[target];
}
const countries = Object.fromEntries(rows('iso3166.tab').map((line) => line.split('\t')));
const sorted = (record) => Object.fromEntries(Object.entries(record).sort(([a], [b]) => a.localeCompare(b)));
const output = new URL('../server/zone-countries.json', import.meta.url);
writeFileSync(output, JSON.stringify({ zones: sorted(zones), countries: sorted(countries) }) + '\n');
console.log(`Wrote ${Object.keys(zones).length} zones and ${Object.keys(countries).length} countries`);
