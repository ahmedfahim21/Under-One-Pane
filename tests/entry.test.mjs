import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from '../server/game.ts';
import { isPhone } from '../src/ui/phone.ts';
import { invitationLink, shareControls } from '../src/ui/share-link.ts';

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
  const pages = ['stormglass', 'handoff', 'privacy', 'consent'];
  await Promise.all(pages.map(page => writeFile(join(dir, page + '.html'), '<title>' + page + '</title>')));
  const server = createServer(join(dir, 'stormglass.html'), ':memory:');
  await server.listen(0, '127.0.0.1');
  const base = 'http://127.0.0.1:' + server.transport.server.address().port;
  try {
    for (const [path, headers, page] of [
      ['/?room=AbC', { 'User-Agent': 'iPhone' }, 'handoff'],
      ['/?room=AbC', { 'Sec-CH-UA-Mobile': '?1' }, 'handoff'],
      ['/?room=AbC', { 'Sec-CH-UA-Mobile': '?0' }, 'stormglass'],
      ['/privacy', { 'User-Agent': 'iPhone' }, 'privacy'],
      ['/consent', { 'User-Agent': 'iPhone' }, 'consent'],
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

test('only the notice pages carry notice links, and the phone handoff carries none', async () => {
  const { fillVisitorPage } = await import('../scripts/visitor-page.mjs');
  const template = '<title>PAGE_TITLE</title><img src="PANE_MARK"><!-- ARTICLE --><!-- LINKS --><!-- BEHAVIOR -->';
  const handoff = fillVisitorPage(template, 'mark.svg', { title: 'Play on a computer', body: '<h1>Handoff</h1>', script: '<script>go()</script>' });
  assert.equal(handoff, '<title>Play on a computer</title><img src="mark.svg"><h1>Handoff</h1><script>go()</script>');
  const notice = fillVisitorPage(template, 'mark.svg', { title: 'Privacy', body: '<h1>Privacy</h1>', links: true });
  assert.equal(notice, '<title>Privacy</title><img src="mark.svg"><h1>Privacy</h1><nav id="page-links"><a href="/privacy">Privacy</a><a href="/consent">Voice consent</a></nav>');
});

test('hashed asset packs are served for a year and other asset paths are not found', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pane-pack-'));
  await writeFile(join(dir, 'stormglass.html'), '<title>stormglass</title>');
  await mkdir(join(dir, 'assets'));
  await writeFile(join(dir, 'assets', '0123456789abcdef.pack'), Buffer.from([1, 2, 3, 4]));
  await writeFile(join(dir, 'secret.txt'), 'private');
  const server = createServer(join(dir, 'stormglass.html'), ':memory:');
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
