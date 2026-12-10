import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { Script } from 'node:vm';

test('the build ships the GLBs, surfaces and sound bank in one hashed pack beside a small page', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'stormglass-'));
  try {
    const file = join(directory, 'index.html');
    await promisify(execFile)(process.execPath, [
      fileURLToPath(new URL('../scripts/build.mjs', import.meta.url)),
      file,
    ]);
    const html = await readFile(file, 'utf8');
    assert.ok(html.includes('<title>Under One Pane</title>'));
    // Each entry page has exactly one share slot for the server to fill; notice pages have none.
    const slots = async (name) => (await readFile(join(directory, name), 'utf8')).split('<!-- SHARE -->').length - 1;
    assert.deepEqual([await slots('index.html'), await slots('handoff.html'), await slots('privacy.html'), await slots('consent.html')], [1, 1, 0, 0]);
    assert.ok(html.indexOf('<!-- SHARE -->') < html.indexOf('<style'), 'link previews read only the start of the page');
    for (const name of ['share-card.jpg', 'apple-touch-icon.png'])
      assert.deepEqual(await readFile(join(directory, name)), await readFile(new URL('../assets/brand/' + name, import.meta.url)));
    // Every page names its colours and home-screen icon; the notice pages describe themselves.
    for (const name of ['index.html', 'handoff.html', 'privacy.html', 'consent.html']) {
      const page = await readFile(join(directory, name), 'utf8');
      const head = page.slice(0, page.indexOf('<style'));
      assert.match(head, /<meta name="theme-color" content="#0a1218">/, name);
      assert.match(head, /<link rel="apple-touch-icon" href="apple-touch-icon\.png">/, name);
    }
    assert.match(await readFile(join(directory, 'privacy.html'), 'utf8'), /<meta name="description" content="What Under One Pane stores on your device/);
    assert.match(await readFile(join(directory, 'consent.html'), 'utf8'), /<meta name="description" content="How optional voice chat works/);
    assert.match(html, /id="find-partner"[^>]*hidden/);
    // Player controls are drawn from the live layouts, not a fixed table.
    const controls = html.slice(html.indexOf('id="page-controls"'), html.indexOf('</section>', html.indexOf('id="page-controls"')));
    assert.match(controls, /id="controls-sheet"/);
    assert.match(controls, /data-controls="keyboard" aria-pressed="true"/);
    assert.doesNotMatch(controls, /<table/);
    // The phone page shows a local poster; YouTube is only contacted by the script after a tap.
    const phone = await readFile(join(directory, 'handoff.html'), 'utf8');
    const markup = phone.slice(0, phone.indexOf('<script'));
    assert.match(markup, /<button type="button" id="trailer-play">/);
    assert.doesNotMatch(markup, /<iframe|youtube[-\w]*\.com|ytimg/i);
    assert.match(markup, /plays from YouTube once you press play/);
    assert.match(markup, /url\(share-card\.jpg\)/);
    // #online stays unhidden inside its page, so lobby layout rules must also require the page to be open.
    for (const rule of html.match(/:has\([^{]*#online[^{]*\{/g) ?? []) assert.match(rule, /#page-network:not\(\[hidden\]\)/, rule);
    const menu = html.slice(html.indexOf('<section class="front-menu"'), html.indexOf('</main>'));
    assert.doesNotMatch(menu, /rooftop conservatory/i);
    assert.ok(menu.includes('<h1 id="menu-title">Under One Pane</h1>'));
    assert.match(html, /<div id="cinema" hidden><p id="opening-location"[^>]* hidden>The Rooftop Conservatory<\/p>/);
    const home = menu.slice(menu.indexOf('<div id="menu-home">'), menu.indexOf('<div id="menu-detail"'));
    assert.match(home, /id="menu-play"[^>]*>Play locally</);
    assert.match(home, /id="open-restart"[^>]*hidden>Restart game</);
    for (const id of ['open-settings', 'open-controls', 'open-credits', 'open-standings'])
      assert.ok(menu.includes('id="' + id + '"') && !home.includes('id="' + id + '"'));
    assert.match(html, /<progress id="loading-progress"[^>]+aria-label=/);
    assert.match(html, /id="retry-loading"[^>]*hidden>Reload game</);
    for (const [file, type] of [
      ['palm-house.webp', 'image/webp'],
      ['palm-vine-detail.webp', 'image/webp'],
      ['seed-archive.webp', 'image/webp'],
      ['freight-at-dusk.webp', 'image/webp'],
      ['last-shutter.webp', 'image/webp'],
      ['archive-moth-detail.webp', 'image/webp'],
      ['archive-window.webp', 'image/webp'],
      ['pane-mark.svg', 'image/svg+xml'],
    ]) {
      const original = await readFile(new URL('../assets/brand/' + file, import.meta.url));
      assert.ok(html.includes('data:' + type + ';base64,' + original.toString('base64')), file);
    }
    const motion = html.slice(html.indexOf('<div class="title-plate"'), html.indexOf('<div class="menu-inner">'));
    assert.equal((motion.match(/class="painting-motion"/g) || []).length, 4);
    const ids = new Set(Array.from(motion.matchAll(/ id="([^"]+)"/g), (match) => match[1]));
    for (const ref of motion.matchAll(/href="#([^"]+)"|url\(#([^)]+)\)/g)) {
      assert.ok(ids.has(ref[1] || ref[2]), 'missing painting detail ' + ref[0]);
    }
    assert.doesNotMatch(motion, /PANE_[A-Z_]+|<!-- TITLE PAINTINGS -->/);
    assert.doesNotMatch(html, /type="application\/octet-stream"|type="audio\/mpeg"/);
    assert.ok(Buffer.byteLength(html) < 8e6, 'page stays small: ' + Buffer.byteLength(html));
    const manifest = JSON.parse(html.match(/<script type="application\/json" id="asset-manifest">([^<]+)<\/script>/)[1]);
    assert.match(manifest.url, /^assets\/[0-9a-f]{16}\.pack$/);
    const pack = await readFile(join(directory, manifest.url));
    assert.equal(pack.length, manifest.size);
    const assetIds = Object.keys(manifest.entries);
    const slice = (id) => pack.subarray(manifest.entries[id][0], manifest.entries[id][0] + manifest.entries[id][1]);
    const models = assetIds.filter((id) => id.startsWith('model-')).map((id) => [id, id.slice(6), slice(id)]);
    assert.deepEqual(
      models.map(([, name]) => name),
      [
        'fan',
        'seed-launcher',
        'root-planter',
        'bridge-latch',
        'roof-vent',
        'maintenance-cart',
        'fan-rotor',
        'seed-projectile',
        'cart',
        'cart-switch',
        'vine-bumper',
        'station-door',
        'track-sign',
        'wind-spinner',
        'shutter-slats',
        'vine-step',
        'shutter-crank',
        'orange-gardener',
        'teal-gardener',
        'leafy-branch',
        'open-vine-hoop',
        'arched-grid-panel',
        'caged-globe-lantern',
        'curved-pipe-assembly',
        'potted-flower-cluster',
        'crank-reel',
        'drum-housing',
        'braced-square-frame',
        'palm-fernery',
        'freight-derrick',
        'tidal-regulator',
      ],
    );
    const paths = JSON.parse(await readFile(new URL('../assets/models.json', import.meta.url), 'utf8'));
    for (const [, name, bytes] of models) {
      const expected = await readFile(new URL('../assets/' + paths[name], import.meta.url));
      assert.equal(Buffer.compare(bytes, expected), 0, name);
    }
    const surfaces = assetIds.filter((id) => id.startsWith('surface-')).map((id) => [id, id.slice(8), slice(id)]);
    const expectedFiles = ['wood', 'brick', 'iron', 'soil', 'roof-slate', 'landing-slate', 'worn-steel', 'rail-ballast', 'nursery-loam']
      .flatMap((id) => ['color', 'rough', 'normal'].map((map) => id + '-' + map + '.jpg'))
      .concat(
        'sky-sky.hdr',
        'conservatory-distance.jpg',
        'conservatory-midground.png',
        'palm-house-skyline.jpg',
        'silk-moth.webp',
        'yard-setts.jpg',
      );
    assert.deepEqual(
      surfaces.map((m) => m[1]),
      expectedFiles.map((file) => file.split('.')[0]),
    );
    for (const [i, [, , bytes]] of surfaces.entries()) {
      const original = await readFile(new URL('../assets/surfaces/' + expectedFiles[i], import.meta.url));
      assert.equal(Buffer.compare(original, bytes), 0, expectedFiles[i]);
    }
    const bank = JSON.parse(
      await readFile(new URL('../assets/audio/manifest.json', import.meta.url), 'utf8'),
    );
    const audio = assetIds.filter((id) => id.startsWith('audio-')).map((id) => [id, id.slice(6), slice(id)]);
    // Sounds lead the pack so menu audio is ready first.
    assert.deepEqual(assetIds.slice(0, audio.length), audio.map(([id]) => id));
    assert.equal(assetIds.length, audio.length + surfaces.length + models.length);
    assert.deepEqual(
      audio.map((m) => m[1]),
      bank.entries.map((e) => e.id),
    );
    for (const [i, m] of audio.entries()) {
      const mp3 = await readFile(new URL('../assets/audio/' + bank.entries[i].file, import.meta.url));
      assert.equal(Buffer.compare(m[2], mp3), 0, bank.entries[i].file);
    }
    assert.doesNotMatch(html, /<script\b[^>]*\bsrc=/);
    const script = html.match(/<script>([\s\S]+?)<\/script>/);
    assert.ok(script, 'inline game script');
    assert.doesNotThrow(() => new Script(script[1]));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('the static package runs from any folder of another host and plays online through the public server', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'pane-static-'));
  try {
    await promisify(execFile)(process.execPath, [
      fileURLToPath(new URL('../scripts/build.mjs', import.meta.url)),
      join(directory, 'index.html'),
      '--server=https://game.example',
    ]);
    assert.deepEqual((await readdir(directory)).sort(), ['apple-touch-icon.png', 'assets', 'consent.html', 'index.html', 'privacy.html', 'share-card.jpg', 'ui']);
    const html = await readFile(join(directory, 'index.html'), 'utf8');
    assert.match(html, /^<!doctype html>\s*<html lang="en" data-server="https:\/\/game\.example\/">/);
    assert.doesNotMatch(html, /http:\/\/(?!www\.w3\.org|localhost)[a-z0-9.-]+\.[a-z]{2,}/, 'hosts refuse insecure addresses');
    // Addresses starting at the host's root would miss a game uploaded into a folder.
    for (const name of ['index.html', 'privacy.html', 'consent.html']) {
      const page = (await readFile(join(directory, name), 'utf8')).replace(/<script>[^]*?<\/script>/g, '');
      assert.doesNotMatch(page, /(?:href|src)="\/|url\(\//, name);
      assert.ok(!page.includes('<!-- SHARE -->'), name);
      for (const [, path] of page.matchAll(/(?:href|src)="([^"#:]+)"/g)) await readFile(join(directory, path));
    }
    const manifest = JSON.parse(html.match(/id="asset-manifest">([^<]+)<\/script>/)[1]);
    assert.deepEqual(await readdir(join(directory, 'assets')), [manifest.url.replace('assets/', '')]);
  } finally {
    await rm(directory, { recursive: true });
  }
});
