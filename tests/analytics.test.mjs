import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@colyseus/sdk';
import { openDatabase } from '../server/database.ts';
import { openAnalytics, visitCountry, visitSource } from '../server/analytics.ts';
import { statsAuthorized } from '../server/stats-page.ts';
import { createServer } from '../server/game.ts';

const chrome = 'Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/145 Safari/537.36';
const empty = (day) => ({
  day,
  pages: { game: { views: 0, visitors: 0 }, phone: { views: 0, visitors: 0 } },
  events: { 'local-start': 0, 'local-chapter': 0, 'local-finish': 0, 'room-private': 0, 'room-quick': 0, 'room-join': 0, 'online-start': 0, 'online-chapter': 0, 'online-finish': 0, 'voice-join': 0 },
  sources: {},
  countries: {},
});

test('visit sources keep only a hostname or campaign tag, and countries come from known time zones', () => {
  assert.equal(visitSource({}), 'direct');
  assert.equal(visitSource({ referrer: 'https://www.Reddit.com/r/games/comments/1?x=secret' }), 'reddit.com');
  assert.equal(visitSource({ referrer: 'https://coop.ahmedfahim.dev/privacy', host: 'coop.ahmedfahim.dev' }), 'direct');
  assert.equal(visitSource({ referrer: 'http://localhost:2567/', host: 'localhost:2567' }), 'direct');
  assert.equal(visitSource({ referrer: 'https://news.ycombinator.com/', campaign: ' Launch<Week> ' }), 'utm:launchweek');
  assert.equal(visitSource({ referrer: 'not a url' }), 'unknown');
  assert.equal(visitSource({ referrer: 'javascript:alert(1)' }), 'unknown');
  assert.equal(visitCountry('Asia/Calcutta'), 'IN');
  assert.equal(visitCountry('Europe/Berlin'), 'DE');
  assert.equal(visitCountry('Etc/UTC'), 'unknown');
  assert.equal(visitCountry('<script>'), 'unknown');
  assert.equal(visitCountry('constructor'), 'unknown');
  assert.equal(visitCountry(undefined), 'unknown');
});

test('visitors count once a day, bots are skipped, and old hashes are dropped when the day turns', () => {
  const db = openDatabase(':memory:');
  let clock = new Date('2026-12-09T10:00:00Z');
  const analytics = openAnalytics(db, () => clock);
  try {
    const india = { timeZone: 'Asia/Kolkata', referrer: 'https://www.reddit.com/r/x' };
    assert.equal(analytics.visit('game', '1.1.1.1', chrome, india), true);
    assert.equal(analytics.visit('game', '1.1.1.1', chrome, { timeZone: 'Europe/Berlin' }), true);
    assert.equal(analytics.visit('game', '2.2.2.2', chrome, { timeZone: 'Europe/Berlin' }), true);
    assert.equal(analytics.visit('phone', '1.1.1.1', chrome, india), true);
    assert.equal(analytics.visit('game', '3.3.3.3', 'Googlebot/2.1'), false);
    assert.equal(analytics.visit('game', '3.3.3.3', ''), false);
    analytics.event('local-start');
    analytics.event('local-start');
    analytics.event('voice-join');
    const first = {
      ...empty('2026-12-09'),
      pages: { game: { views: 3, visitors: 2 }, phone: { views: 1, visitors: 1 } },
      sources: { 'reddit.com': 2, direct: 1 },
      countries: { IN: 2, DE: 1 },
    };
    first.events['local-start'] = 2;
    first.events['voice-join'] = 1;
    assert.deepEqual(analytics.report(30), [first]);

    clock = new Date('2026-12-10T08:00:00Z');
    analytics.visit('game', '1.1.1.1', chrome, { timeZone: 'Asia/Kolkata' });
    assert.deepEqual(db.prepare('SELECT DISTINCT day FROM visitors').all().map((row) => row.day), ['2026-12-10']);
    const second = { ...empty('2026-12-10'), pages: { game: { views: 1, visitors: 1 }, phone: { views: 0, visitors: 0 } }, sources: { direct: 1 }, countries: { IN: 1 } };
    assert.deepEqual(analytics.report(30), [second, first]);
    assert.deepEqual(analytics.report(1), [second]);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM visitDays').get().n, 3);
  } finally {
    db.close();
  }
});

test('stats sign-in accepts only the configured password', () => {
  const basic = (pair) => 'Basic ' + Buffer.from(pair).toString('base64');
  assert.equal(statsAuthorized(basic('stats:open sesame'), 'open sesame'), true);
  assert.equal(statsAuthorized(basic(':open sesame'), 'open sesame'), true);
  assert.equal(statsAuthorized(basic('stats:open sesam'), 'open sesame'), false);
  assert.equal(statsAuthorized(basic('open sesame'), 'open sesame'), false);
  assert.equal(statsAuthorized(undefined, 'open sesame'), false);
  assert.equal(statsAuthorized('Bearer open sesame', 'open sesame'), false);
});

test('beacons, room activity and the stats page go through the server', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'pane-stats-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const database = join(dir, 'game.sqlite');
  const fixture = fileURLToPath(new URL('../src/ui/index.html', import.meta.url));
  const server = createServer(fixture, database, 'open sesame');
  await server.listen(0, '127.0.0.1');
  const url = 'http://127.0.0.1:' + server.transport.server.address().port;
  const auth = { Authorization: 'Basic ' + Buffer.from('me:open sesame').toString('base64') };
  try {
    const visit = (body, headers = {}) => fetch(url + '/api/visit', {
      method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': chrome, ...headers }, body,
    });
    assert.equal((await visit(JSON.stringify({ page: 'game', timeZone: 'Asia/Kolkata', referrer: 'https://x.com/post' }))).status, 204);
    assert.equal((await visit(JSON.stringify({ page: 'phone' }), { 'x-forwarded-for': '9.9.9.9' })).status, 204);
    assert.equal((await visit(JSON.stringify({ page: 'admin' }))).status, 400);
    assert.equal((await visit('{nope')).status, 400);
    assert.equal((await visit(JSON.stringify({ page: 'game', referrer: 'x'.repeat(3000) }))).status, 413);
    assert.equal((await fetch(url + '/api/events/local-start', { method: 'POST' })).status, 204);
    assert.equal((await fetch(url + '/api/events/online-finish', { method: 'POST' })).status, 404);
    const host = await new Client(url).create('greenhouse');
    const guest = await new Client(url).joinById(host.roomId);
    await Promise.all([host.leave(), guest.leave()]);

    const denied = await fetch(url + '/stats');
    assert.equal(denied.status, 401);
    assert.match(denied.headers.get('www-authenticate'), /^Basic realm="Under One Pane stats"/);
    const page = await fetch(url + '/stats', { headers: auth });
    assert.equal(page.status, 200);
    assert.equal(page.headers.get('cache-control'), 'no-store');
    const html = await page.text();
    assert.match(html, /<meta name="robots" content="noindex">/);
    assert.match(html, /1 visitors on the game, 1 on the phone handoff/);
    assert.match(html, /<td>x\.com<\/td><td>1<\/td>/);
    assert.match(html, /<td>India<\/td><td>1<\/td>/);
    assert.match(html, /<td>Local games started<\/td><td>1<\/td>/);
    assert.match(html, /<td>Private rooms opened<\/td><td>1<\/td>/);
    assert.match(html, /<td>Room joins<\/td><td>2<\/td>/);
    for (let i = 0; i < 10; i++) await (await fetch(url + '/stats', { headers: { 'x-forwarded-for': '7.7.7.7' } })).text();
    assert.equal((await fetch(url + '/stats', { headers: { 'x-forwarded-for': '7.7.7.7', ...auth } })).status, 200);
    assert.equal((await fetch(url + '/stats', { headers: { 'x-forwarded-for': '7.7.7.7' } })).status, 429);
  } finally {
    await server.gracefullyShutdown(false);
  }
  const closed = createServer(fixture, ':memory:', '');
  await closed.listen(0, '127.0.0.1');
  try {
    const response = await fetch('http://127.0.0.1:' + closed.transport.server.address().port + '/stats');
    assert.equal(response.status, 404);
  } finally {
    await closed.gracefullyShutdown(false);
  }
});
