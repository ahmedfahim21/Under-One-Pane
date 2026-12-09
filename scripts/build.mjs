import { build } from 'esbuild';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fillVisitorPage } from './visitor-page.mjs';
import { assetPack } from './asset-pack.mjs';
const here = new URL('../', import.meta.url);
const load = (file, encoding) => readFile(new URL(file, here), encoding);
const assets = Object.entries(JSON.parse(await load('assets/models.json', 'utf8')));
const audioManifest = JSON.parse(await load('assets/audio/manifest.json', 'utf8'));
const recordings = await Promise.all(
  audioManifest.entries.map(async ({ id, file }) => ['audio-' + id, await load('assets/audio/' + file)]),
);
const surfaceFiles = ['wood', 'brick', 'iron', 'soil', 'roof-slate', 'landing-slate', 'worn-steel', 'rail-ballast', 'nursery-loam']
  .flatMap((name) => ['color', 'rough', 'normal'].map((kind) => name + '-' + kind + '.jpg'))
  .concat(
    'sky-sky.hdr',
    'conservatory-distance.jpg',
    'conservatory-midground.png',
    'palm-house-skyline.jpg',
    'silk-moth.webp',
    'yard-setts.jpg',
  );
const mark = 'data:image/svg+xml;base64,' + (await load('assets/brand/pane-mark.svg')).toString('base64');
const theme = await load('src/ui/theme.css', 'utf8');
const visitor = await load('src/ui/visitor.html', 'utf8');
const privacy = await load('src/ui/privacy.html', 'utf8');
const consent = await load('src/ui/consent.html', 'utf8');
const visitorPage = (title, body, script = '') => fillVisitorPage(visitor, mark, { title, body, script });
const noticePage = (title, body) => fillVisitorPage(visitor, mark, { title, body, links: true });
const handoffScript = await build({
  stdin: { contents: "import { showHandoff } from './handoff.ts'; showHandoff();", resolveDir: fileURLToPath(new URL('src/ui/', here)) },
  bundle: true, minify: true, write: false,
});
const handoffBody = await load('src/ui/handoff.html', 'utf8');
const handoff = visitorPage('Play on a computer', handoffBody, '<script>' + handoffScript.outputFiles[0].text + '</script>');
const [template, css, motionCss, paintingTemplate, result, models, surfaces] = await Promise.all([
  load('src/ui/index.html', 'utf8'),
  load('src/ui/style.css', 'utf8'),
  load('src/ui/title-motion.css', 'utf8'),
  load('src/ui/title-paintings.html', 'utf8'),
  build({
    entryPoints: [fileURLToPath(new URL('src/app/entry.ts', here))],
    bundle: true,
    write: false,
    format: 'iife',
    define: { PHONE_PAGE: JSON.stringify(visitorPage('Play on a computer', handoffBody)) },
    minify: true,
    legalComments: 'inline',
    target: 'es2022',
  }),
  Promise.all(Array.from(assets, async ([name, file]) => ['model-' + name, await load(`assets/${file}`)])),
  Promise.all(surfaceFiles.map(async (file) => ['surface-' + file.split('.')[0], await load('assets/surfaces/' + file)])),
]);
// Sounds first, so menu audio is usable early in the download.
const pack = assetPack([...recordings, ...surfaces, ...models]);
const [serif, italic, sans, serifLicense, sansLicense] = await Promise.all([
  load('assets/type/old-standard.ttf'),
  load('assets/type/old-standard-italic.ttf'),
  load('assets/type/archivo-narrow.ttf'),
  load('assets/type/old-standard-license.txt', 'utf8'),
  load('assets/type/archivo-narrow-license.txt', 'utf8'),
]);
const paintings = {
  PANE_ART: 'palm-house',
  PANE_VINE_DETAIL: 'palm-vine-detail',
  PANE_ARCHIVE: 'seed-archive',
  PANE_FREIGHT: 'freight-at-dusk',
  PANE_SHUTTER: 'last-shutter',
  PANE_MOTH_DETAIL: 'archive-moth-detail',
  PANE_WINDOW_DETAIL: 'archive-window',
  PANE_IVO_PORTRAIT: 'ivo-portrait',
  PANE_NELL_PORTRAIT: 'nell-portrait',
};
const artwork = new Map(await Promise.all(Object.entries(paintings).map(async ([token, file]) => {
  const image = await load('assets/brand/' + file + '.webp');
  return [token, 'data:image/webp;base64,' + image.toString('base64')];
})));
const embedPaintings = (source) => source.replace(/PANE_[A-Z_]+/g, (token) => {
  if (!artwork.has(token)) throw new Error('Missing title artwork: ' + token);
  return artwork.get(token);
});
const embeddedTheme = theme
  .replace('FONT_SERIF', 'data:font/ttf;base64,' + serif.toString('base64'))
  .replace('FONT_ITALIC', 'data:font/ttf;base64,' + italic.toString('base64'))
  .replace('FONT_SANS', 'data:font/ttf;base64,' + sans.toString('base64'));
const sheet = embedPaintings(css + '\n' + motionCss);
const hostedFonts = { FONT_SERIF: 'old-standard.ttf', FONT_ITALIC: 'old-standard-italic.ttf', FONT_SANS: 'archivo-narrow.ttf' };
const analyticsPath = process.env.VERCEL_ANALYTICS_PATH || '';
if (analyticsPath && !/^(\/[a-zA-Z0-9_-]+)+$/.test(analyticsPath)) {
  throw new Error('VERCEL_ANALYTICS_PATH must be a path such as /_vercel/insights');
}
const analytics = analyticsPath
  ? `<script>window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };</script>
<script defer src="${analyticsPath}/script.js"></script>`
  : '';
const output = template
  .replace('<!-- PRIVACY -->', () => privacy).replace('<!-- CONSENT -->', () => consent)
  .replace('<!-- ANALYTICS -->', () => analytics)
  .replace('<!-- TITLE PAINTINGS -->', () => embedPaintings(paintingTemplate))
  .replaceAll('PANE_MARK', () => mark)
  .replace('<!-- STYLE -->', () => `<style id="pane-theme">/* ${serifLicense}\n${sansLicense} */\n${embeddedTheme}</style><style>${sheet}</style>`)
  .replace('<!-- ASSETS -->', () => `<script type="application/json" id="asset-manifest">${JSON.stringify(pack.manifest)}</script>`)
  .replace(
    '<!-- SCRIPT -->',
    () => `<script>${result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}</script>`,
  );
const outputPath = process.argv.slice(2).find((argument) => argument !== '--');
const destination = outputPath ? resolve(outputPath) : fileURLToPath(new URL('dist/stormglass.html', here));
const uiDirectory = resolve(dirname(destination), 'ui');
const packDirectory = resolve(dirname(destination), 'assets');
await rm(packDirectory, { recursive: true, force: true });
await Promise.all([mkdir(uiDirectory, { recursive: true }), mkdir(packDirectory, { recursive: true })]);
await Promise.all([
  writeFile(destination, output),
  writeFile(resolve(packDirectory, pack.name), pack.bytes),
  writeFile(resolve(uiDirectory, 'theme.css'), theme.replace(/FONT_(SERIF|ITALIC|SANS)/g, token => hostedFonts[token])),
  ...Object.values(hostedFonts).map(async name => writeFile(resolve(uiDirectory, name), await load('assets/type/' + name))),
  writeFile(resolve(dirname(destination), 'handoff.html'), handoff),
  writeFile(resolve(dirname(destination), 'privacy.html'), noticePage('Privacy', '<h1>Privacy</h1>' + privacy)),
  writeFile(resolve(dirname(destination), 'consent.html'), noticePage('Voice consent', '<h1>Voice consent</h1>' + consent)),
]);
console.log(`Wrote ${destination}`);
