import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from '../server/game.ts';
import { isPhone } from '../src/ui/phone.ts';
import { invitationLink, shareControls } from '../src/ui/share-link.ts';
import { newRoomCode, normalizeRoomCode } from '../src/online/room-code.ts';
import { Client } from '@colyseus/sdk';

test('phone handoff keeps only the room and preserves case and encoding', () => {
  const url = 'https://game.example/?utm_source=test#progress';
  assert.equal(invitationLink(url, 'Ab+Z'), 'https://game.example/?room=Ab%2BZ');
  assert.equal(invitationLink(url), 'https://game.example/');
  assert.equal(isPhone('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) Mobile/15E148', true), false);
  assert.equal(isPhone('Mozilla/5.0 (Linux; Android 14; Pixel) Chrome/145 Mobile Safari'), true);
  assert.equal(isPhone('Mozilla/5.0 (Linux; Android 14; Tablet) Chrome/145 Safari'), false);
  assert.equal(isPhone('Mozilla/5.0 (Windows NT 10.0; Win64; x64; Touch)'), false);
});

test('handset requests receive the small entry page and can read both notices without loading the game', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pane-entry-'));
  const pages = ['index', 'handoff', 'privacy', 'consent'];
  await Promise.all(pages.map(page => writeFile(join(dir, page + '.html'), '<title>' + page + '</title>')));
  const server = createServer(join(dir, 'index.html'), ':memory:');
  await server.listen(0, '127.0.0.1');
  const base = 'http://127.0.0.1:' + server.transport.server.address().port;
  try {
    for (const [path, headers, page] of [
      ['/?room=AbC', { 'User-Agent': 'iPhone' }, 'handoff'],
      ['/?room=AbC', { 'Sec-CH-UA-Mobile': '?1' }, 'handoff'],
      ['/?room=AbC', { 'Sec-CH-UA-Mobile': '?0' }, 'index'],
      ['/privacy', { 'User-Agent': 'iPhone' }, 'privacy'],
      ['/consent', { 'User-Agent': 'iPhone' }, 'consent'],
      ['/privacy.html', {}, 'privacy'],
      ['/consent.html', {}, 'consent'],
    ]) {
      const response = await fetch(base + path, { headers });
      assert.equal(response.status, 200);
      assert.equal(await response.text(), '<title>' + page + '</title>');
      if (path.startsWith('/?')) assert.match(response.headers.get('vary'), /User-Agent, Sec-CH-UA-Mobile/i);
    }
  } finally {
    await server.gracefullyShutdown(false);
    await rm(dir, { recursive: true });
  }
});

test('game requests and invitations go to the page’s own site, or to the server a static package names', async () => {
  const { gameAddress, serverUrl } = await import('../src/online/address.ts');
  const saved = ['document', 'location'].map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]);
  const page = (href, dataset) => {
    Object.defineProperty(globalThis, 'location', { configurable: true, value: { href } });
    Object.defineProperty(globalThis, 'document', { configurable: true, value: { documentElement: { dataset } } });
    return [serverUrl('/api/leaderboard'), invitationLink(gameAddress(), 'KXP-M4Q')];
  };
  try {
    assert.deepEqual(page('https://own.example/?utm_source=x', {}),
      ['https://own.example/api/leaderboard', 'https://own.example/?room=KXP-M4Q']);
    assert.deepEqual(page('https://host.example/uploads/42/index.html?frame=1', { server: 'https://game.example/' }),
      ['https://game.example/api/leaderboard', 'https://game.example/?room=KXP-M4Q']);
  } finally {
    for (const [key, descriptor] of saved) descriptor ? Object.defineProperty(globalThis, key, descriptor) : delete globalThis[key];
  }
});

test('a denied clipboard selects the whole invitation for manual sharing', async t => {
  const share = {}, copy = {}, status = {}, field = { value: 'https://game.example/?room=AbC', select() { this.selected = this.value; } };
  t.mock.method(console, 'info', () => {});
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {
    clipboard: { writeText: async () => { throw new DOMException('Clipboard denied', 'NotAllowedError'); } },
  } });
  try {
    shareControls(share, copy, field, status);
    assert.equal(share.hidden, true);
    await copy.onclick();
    assert.equal(field.selected, field.value);
    assert.match(status.textContent, /selected/);
  } finally { if (original) Object.defineProperty(globalThis, 'navigator', original); else delete globalThis.navigator; }
});

test('the share sheet sends the invitation message with the link', async () => {
  const share = {}, copy = {}, status = {}, field = { value: 'https://game.example/?room=KXP-M4Q' };
  const shared = [];
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { share: async (data) => { shared.push(data); } } });
  try {
    shareControls(share, copy, field, status, () => 'Come play with me.');
    assert.equal(share.hidden, false);
    await share.onclick();
    assert.deepEqual(shared, [{ title: 'Under One Pane', text: 'Come play with me.', url: field.value }]);
  } finally { if (original) Object.defineProperty(globalThis, 'navigator', original); else delete globalThis.navigator; }
});

test('the phone trailer embeds in privacy-enhanced mode, plays inline and hides unrelated videos', async () => {
  const { trailerEmbed, trailerId } = await import('../src/ui/handoff.ts');
  assert.equal(trailerId, '4HWPxJK5Zv0');
  const url = new URL(trailerEmbed(trailerId));
  assert.equal(url.origin + url.pathname, 'https://www.youtube-nocookie.com/embed/4HWPxJK5Zv0');
  assert.deepEqual(Object.fromEntries(url.searchParams), { autoplay: '1', playsinline: '1', rel: '0' });
});

test('room codes are short, unambiguous and forgiving to type', () => {
  const codes = new Set(Array.from({ length: 500 }, () => newRoomCode()));
  assert.equal(codes.size, 500);
  for (const code of codes) assert.match(code, /^[A-HJ-NP-Z2-9]{3}-[A-HJ-NP-Z2-9]{3}$/);
  const taken = new Set();
  const first = newRoomCode((code) => { if (taken.size < 3) { taken.add(code); return true; } return false; });
  assert.equal(taken.size, 3, 'a taken code is drawn again');
  assert.ok(!taken.has(first));
  assert.equal(normalizeRoomCode('kxp m4q'), 'KXP-M4Q');
  assert.equal(normalizeRoomCode(' KXPM4Q '), 'KXP-M4Q');
  assert.equal(normalizeRoomCode('kxp-m4q'), 'KXP-M4Q');
  assert.equal(normalizeRoomCode(' legacy_id '), 'legacy_id', 'anything else is passed through trimmed');
});

test('entry pages fill their share slot, so a pasted invitation names the team and the open seat', async () => {
  // A checkout can be inside a hidden worktree folder. Its public image must still resolve.
  const dir = await mkdtemp(join(tmpdir(), '.pane-share-'));
  await writeFile(join(dir, 'index.html'), '<head><title>game</title><!-- SHARE --></head><body>game</body>');
  await writeFile(join(dir, 'handoff.html'), '<head><title>phone</title><!-- SHARE --></head><body>phone</body>');
  await writeFile(join(dir, 'share-card.jpg'), 'card');
  const server = createServer(join(dir, 'index.html'), ':memory:');
  await server.listen(0, '127.0.0.1');
  const base = 'http://127.0.0.1:' + server.transport.server.address().port;
  const meta = (html, name) => html.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)">`))?.[1];
  const rooms = [];
  try {
    // Behind Caddy the request keeps its public host and reports the original protocol.
    const plain = await (await fetch(base + '/', { headers: { 'X-Forwarded-Proto': 'https' } })).text();
    const secure = base.replace('http:', 'https:');
    assert.ok(plain.startsWith('<head><title>game</title><link rel="canonical" href="' + secure + '/">') && plain.endsWith('</head><body>game</body>'));
    const card = secure + '/share-card.jpg?v=' + createHash('sha256').update('card').digest('hex').slice(0, 10);
    const description = 'A two-player co-op adventure across stormy rooftops. Get the last seeds on the block home before the storm. Free in your browser, online or split screen.';
    const alt = 'Under One Pane: two gardeners carry a crate of seeds past a lit palm house in the rain';
    assert.deepEqual(Object.fromEntries([...plain.matchAll(/<meta (?:property|name)="([^"]+)" content="([^"]*)">/g)].map((m) => [m[1], m[2]])), {
      description,
      'og:type': 'website', 'og:site_name': 'Under One Pane', 'og:locale': 'en_US',
      'og:title': 'Under One Pane: a two-player co-op adventure', 'og:description': description,
      'og:url': secure + '/', 'og:image': card, 'og:image:type': 'image/jpeg',
      'og:image:width': '1200', 'og:image:height': '630', 'og:image:alt': alt,
      'twitter:card': 'summary_large_image', 'twitter:title': 'Under One Pane: a two-player co-op adventure',
      'twitter:description': description, 'twitter:image': card, 'twitter:image:alt': alt,
    });
    const game = JSON.parse(plain.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]);
    assert.deepEqual([game['@type'], game.name, game.url, game.image, game.numberOfPlayers.value, game.isAccessibleForFree, game.offers.price],
      ['VideoGame', 'Under One Pane', secure + '/', secure + '/share-card.jpg', 2, true, 0]);

    const tags = (html) => html.slice(html.indexOf('<link rel="canonical"'), html.indexOf('</head>'));
    for (const agent of [
      'Twitterbot/1.0', 'facebookexternalhit/1.1 (+https://www.facebook.com/externalhit_uatext.php)',
      'Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)',
      'Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)', 'LinkedInBot/1.0',
      'WhatsApp/2.24.1 i', 'TelegramBot (like TwitterBot)', 'Bluesky Cardyb/1.1',
    ]) {
      const response = await fetch(base + '/', {
        headers: { 'User-Agent': agent, 'X-Forwarded-Proto': 'https', 'Sec-CH-UA-Mobile': '?1' },
      });
      assert.equal(response.status, 200);
      assert.match(response.headers.get('content-type'), /^text\/html; charset=utf-8$/i);
      assert.match(response.headers.get('vary'), /User-Agent/i);
      assert.match(response.headers.get('vary'), /Sec-CH-UA-Mobile/i);
      assert.equal(response.headers.get('cache-control'), 'no-cache');
      const preview = await response.text();
      assert.ok(Buffer.byteLength(preview) < 8192, agent);
      assert.match(preview, /^<!doctype html>.*<title>Under One Pane<\/title>.*<\/head>.*<\/html>$/s);
      assert.equal(tags(preview), tags(plain), agent);
      assert.doesNotMatch(preview, /<body>(game|phone)|<style|<script(?! type="application\/ld\+json")|data:image/);
    }
    for (const agent of ['Googlebot/2.1', 'Mozilla/5.0 Chrome/145 Safari/537.36', 'NotTwitterbot/1.0']) {
      assert.equal(await (await fetch(base, { headers: { 'User-Agent': agent, 'X-Forwarded-Proto': 'https' } })).text(), plain);
    }
    const bot = { 'User-Agent': 'Twitterbot/1.0' };
    const head = await fetch(base, { method: 'HEAD', headers: bot });
    assert.equal(head.status, 200);
    assert.ok(Number(head.headers.get('content-length')) > 0 && Number(head.headers.get('content-length')) < 8192);
    assert.equal(await head.text(), '');
    const image = await fetch(card.replace('https:', 'http:'), { headers: bot });
    assert.equal(image.status, 200);
    assert.equal(image.headers.get('content-type'), 'image/jpeg');
    assert.equal(await image.text(), 'card');

    const host = await new Client(base).create('greenhouse', { gardener: 1, team: 'Tom & "Jo" <3' });
    rooms.push(host);
    assert.match(host.roomId, /^[A-HJ-NP-Z2-9]{3}-[A-HJ-NP-Z2-9]{3}$/);
    const lookup = async (id) => { const response = await fetch(base + '/api/rooms/' + id); return [response.status, await response.json()]; };
    assert.deepEqual(await lookup(host.roomId), [200, { team: 'Tom & "Jo" <3', open: 0 }]);
    const invited = await (await fetch(base + '/?room=' + host.roomId)).text();
    const previewRoom = async () => (await fetch(base + '/?room=' + host.roomId, { headers: bot })).text();
    assert.equal(tags(await previewRoom()), tags(invited));
    assert.equal(meta(invited, 'og:title'), 'Tom &#38; &#34;Jo&#34; &#60;3 saved you a seat');
    assert.equal(meta(invited, 'og:description'), 'Join your friend in Under One Pane, a two-player co-op adventure across the rooftops. Opens in your browser, nothing to install.');
    assert.equal(meta(invited, 'og:url'), base + '/?room=' + host.roomId);
    assert.equal(meta(invited, 'twitter:title'), meta(invited, 'og:title'));
    assert.match(invited, /<link rel="canonical" href="http:\/\/127\.0\.0\.1:\d+\/">/, 'an invitation is not its own page to index');
    // Previews name neither the characters nor, in structured data, the team.
    assert.doesNotMatch(invited.slice(0, invited.indexOf('</head>')), /Ivo|Nell/);
    assert.doesNotMatch(invited.match(/<script type="application\/ld\+json">.*?<\/script>/)[0], /Jo/);
    const phone = await (await fetch(base + '/?room=' + host.roomId, { headers: { 'User-Agent': 'iPhone' } })).text();
    assert.ok(phone.includes('<body>phone</body>'));
    assert.equal(meta(phone, 'og:title'), meta(invited, 'og:title'));

    const unnamed = await new Client(base).create('greenhouse');
    rooms.push(unnamed);
    assert.deepEqual(await lookup(unnamed.roomId), [200, { team: null, open: 1 }]);
    assert.equal(meta(await (await fetch(base + '/?room=' + unnamed.roomId)).text(), 'og:title'), 'A friend saved you a seat');

    rooms.push(await new Client(base).joinById(host.roomId));
    assert.deepEqual(await lookup(host.roomId), [200, { team: 'Tom & "Jo" <3', open: null }], 'a full room offers no seat');
    const full = await (await fetch(base + '/?room=' + host.roomId)).text();
    assert.equal(tags(await previewRoom()), tags(full));
    assert.equal(meta(full, 'og:title'), 'Under One Pane: a two-player co-op adventure');
    assert.equal(meta(full, 'og:url'), base + '/');
    assert.deepEqual(await lookup('ZZZ-ZZZ'), [404, { error: 'That room has closed.' }]);
    assert.deepEqual(await lookup('..%2F..%2Fetc'), [404, { error: 'That room has closed.' }]);
  } finally {
    await Promise.allSettled(rooms.map((room) => room.leave()));
    await server.gracefullyShutdown(false);
    await rm(dir, { recursive: true });
  }
});

test('only the notice pages carry notice links, and the phone handoff carries none', async () => {
  const { fillVisitorPage } = await import('../scripts/visitor-page.mjs');
  const template = '<title>PAGE_TITLE</title><img src="PANE_MARK"><!-- ARTICLE --><!-- LINKS --><!-- BEHAVIOR -->';
  const handoff = fillVisitorPage(template, 'mark.svg', { title: 'Play on a computer', body: '<h1>Handoff</h1>', script: '<script>go()</script>' });
  assert.equal(handoff, '<title>Play on a computer</title><img src="mark.svg"><h1>Handoff</h1><script>go()</script>');
  const slotted = '<!-- SHARE -->' + template;
  assert.equal(fillVisitorPage(slotted, 'mark.svg', { title: 'Play on a computer', body: '', share: true }).indexOf('<!-- SHARE -->'), 0, 'the handoff keeps its share slot');
  assert.ok(!fillVisitorPage(slotted, 'mark.svg', { title: 'Privacy', body: '', links: true }).includes('<!-- SHARE -->'), 'notice pages drop it');
  assert.equal(fillVisitorPage(slotted, 'mark.svg', { title: 'Privacy', body: '', description: 'Data & "you"' }).indexOf('<meta name="description" content="Data &#38; &#34;you&#34;">'), 0);
  const notice = fillVisitorPage(template, 'mark.svg', { title: 'Privacy', body: '<h1>Privacy</h1>', links: true });
  assert.equal(notice, '<title>Privacy</title><img src="mark.svg"><h1>Privacy</h1><nav id="page-links"><a href="privacy.html">Privacy</a><a href="consent.html">Voice consent</a></nav>');
});

test('hashed asset packs are served for a year and other asset paths are not found', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pane-pack-'));
  await writeFile(join(dir, 'index.html'), '<title>stormglass</title>');
  await mkdir(join(dir, 'assets'));
  await writeFile(join(dir, 'assets', '0123456789abcdef.pack'), Buffer.from([1, 2, 3, 4]));
  await writeFile(join(dir, 'secret.txt'), 'private');
  const server = createServer(join(dir, 'index.html'), ':memory:');
  await server.listen(0, '127.0.0.1');
  const base = 'http://127.0.0.1:' + server.transport.server.address().port;
  try {
    const pack = await fetch(base + '/assets/0123456789abcdef.pack');
    assert.equal(pack.status, 200);
    assert.deepEqual([...new Uint8Array(await pack.arrayBuffer())], [1, 2, 3, 4]);
    assert.equal(pack.headers.get('cache-control'), 'public, max-age=31536000, immutable');
    assert.equal(pack.headers.get('content-type'), 'application/octet-stream');
    for (const path of ['/assets/fedcba9876543210.pack', '/assets/..%2Fsecret.txt', '/assets/0123456789ABCDEF.pack', '/assets/0123.pack']) {
      const response = await fetch(base + path);
      assert.equal(response.status, 404, path);
      await response.arrayBuffer();
    }
    const page = await fetch(base + '/');
    assert.equal(await page.text(), '<title>stormglass</title>');
  } finally {
    await server.gracefullyShutdown(false);
    await rm(dir, { recursive: true });
  }
});
