import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { Script } from 'node:vm';

test('the offline build embeds the shipping GLBs, mastered sound bank and valid inline JavaScript', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'stormglass-'));
  try {
    const file = join(directory, 'stormglass.html');
    await promisify(execFile)(process.execPath, [
      fileURLToPath(new URL('../scripts/build.mjs', import.meta.url)),
      file,
    ], { env: { ...process.env, VERCEL_ANALYTICS_PATH: '' } });
    const html = await readFile(file, 'utf8');
    assert.ok(html.includes('<title>Under One Pane</title>'));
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
    const models = [
      ...html.matchAll(/<script type="application\/octet-stream" id="model-([\w-]+)">([^<]+)<\/script>/g),
    ];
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
    for (const [, name, encoded] of models) {
      const expected = await readFile(new URL('../assets/' + paths[name], import.meta.url));
      assert.equal(Buffer.compare(Buffer.from(encoded, 'base64'), expected), 0, name);
    }
    const surfaces = [
      ...html.matchAll(/<script type="application\/octet-stream" id="surface-([\w-]+)">([^<]+)<\/script>/g),
    ];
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
    for (const [i, [, , encoded]] of surfaces.entries()) {
      const original = await readFile(new URL('../assets/surfaces/' + expectedFiles[i], import.meta.url));
      assert.equal(Buffer.compare(original, Buffer.from(encoded, 'base64')), 0, expectedFiles[i]);
    }
    const bank = JSON.parse(
      await readFile(new URL('../assets/audio/manifest.json', import.meta.url), 'utf8'),
    );
    const audio = [...html.matchAll(/<script type="audio\/mpeg" id="audio-([\w-]+)">([^<]+)<\/script>/g)];
    assert.deepEqual(
      audio.map((m) => m[1]),
      bank.entries.map((e) => e.id),
    );
    for (const [i, m] of audio.entries()) {
      const mp3 = await readFile(new URL('../assets/audio/' + bank.entries[i].file, import.meta.url));
      assert.deepEqual(Buffer.from(m[2], 'base64'), mp3);
    }
    assert.doesNotMatch(html, /<script\b[^>]*\bsrc=/);
    const script = html.match(/<script>([\s\S]+?)<\/script>/);
    assert.ok(script, 'inline game script');
    assert.doesNotThrow(() => new Script(script[1]));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('production HTML can load Vercel Analytics through the same origin', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'stormglass-analytics-'));
  try {
    const file = join(directory, 'game.html');
    const build = [fileURLToPath(new URL('../scripts/build.mjs', import.meta.url)), file];
    await promisify(execFile)(process.execPath, build, {
      env: { ...process.env, VERCEL_ANALYTICS_PATH: '/insights-abc123' },
    });
    const html = await readFile(file, 'utf8');
    assert.equal(html.match(/<script defer src="\/insights-abc123\/script\.js"><\/script>/g)?.length, 1);
    assert.ok(html.indexOf('window.vaq') < html.indexOf('/insights-abc123/script.js'));
    await assert.rejects(promisify(execFile)(process.execPath, build, {
      env: { ...process.env, VERCEL_ANALYTICS_PATH: 'https://external.example' },
    }), /VERCEL_ANALYTICS_PATH must be a path/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
