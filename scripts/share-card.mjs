// Renders the link preview card and the home-screen icon from the game's own painting, fonts and mark.
// Run: pnpm share-card   (needs Google Chrome; set CHROME to use another Chromium build, macOS sips for JPEG)
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { WEIGHT, setWord } from '../src/ui/lettering.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const data = async (path, type) => `data:${type};base64,${(await readFile(join(root, path))).toString('base64')}`;
const [painting, serif, italic, sans, mark] = await Promise.all([
  data('assets/brand/palm-house.webp', 'image/webp'),
  data('assets/type/old-standard.ttf', 'font/ttf'),
  data('assets/type/old-standard-italic.ttf', 'font/ttf'),
  data('assets/type/archivo-narrow.ttf', 'font/ttf'),
  data('assets/brand/pane-mark.svg', 'image/svg+xml'),
]);

// The home screen's brass title lettering, one SVG per word, with the same gradient and engraved groove.
const DEPTH = 18;
const lettered = (word) => {
  const { parts, width } = setWord(word);
  const path = (layer, drawn) => `<path class="${layer}" d="${drawn.map((p) => p.path).join(' ')}"/>`;
  return `<svg viewBox="${-WEIGHT / 2} 0 ${width + WEIGHT} ${100 + DEPTH}" style="width:${(width + WEIGHT) / 100}em">` +
    path('body', parts) + path('groove', parts.filter((p) => !p.dots)) + '</svg>';
};
const brass = '<svg width="0" height="0" style="position:absolute"><defs><linearGradient id="brass" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100">' +
  '<stop offset="0" stop-color="#fff2d6"/><stop offset=".46" stop-color="#eed8ac"/><stop offset=".54" stop-color="#d4b382"/><stop offset="1" stop-color="#9b8461"/></linearGradient></defs></svg>';

const base = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Conservatory;src:url(${serif})}
@font-face{font-family:Conservatory;font-style:italic;src:url(${italic})}
@font-face{font-family:Workshop;src:url(${sans})}
*{box-sizing:border-box;margin:0}
html,body{overflow:hidden;background:#0a1218;color:#f1eadb}
</style>`;

const card = base + `<style>
body{position:relative;width:1200px;height:630px}
.art{position:absolute;inset:0;background:url(${painting}) 62% 40%/cover}
.shade{position:absolute;inset:0;background:
  linear-gradient(90deg,#0a1218 0%,rgba(10,18,24,.94) 30%,rgba(10,18,24,.6) 47%,rgba(10,18,24,0) 63%),
  linear-gradient(0deg,rgba(10,18,24,.75),rgba(10,18,24,0) 34%)}
.frame{position:absolute;inset:22px;border:1px solid rgba(212,179,130,.42)}
.copy{position:absolute;left:76px;top:70px;bottom:66px;width:520px;display:flex;flex-direction:column}
.brand{display:flex;align-items:center;gap:16px;font:400 19px/1 Workshop;letter-spacing:.2em;text-transform:uppercase;color:#d4b382}
.brand img{width:40px;height:44px}
h1{margin-top:auto;font-weight:400}
.under{display:block;font:italic 400 52px/1.3 Conservatory;color:#eed8ac;margin-bottom:6px;text-shadow:0 2px 18px rgba(10,18,24,.8)}
.name{display:flex;gap:.25em;font-size:104px}
.name svg{height:1.18em;overflow:visible;fill:none;stroke-miterlimit:3;filter:drop-shadow(0 3px 8px rgba(10,18,24,.85))}
.body{stroke:url(#brass);stroke-width:13;stroke-linejoin:miter}
.groove{stroke:#0a1218;stroke-width:2.3;stroke-linejoin:round;opacity:.88}
.foot{display:flex;align-items:center;gap:16px;margin-top:auto;font:400 21px/1 Workshop;color:#a9b3b4}
.foot b{font-weight:400;color:#eed8ac}
.foot i{width:4px;height:4px;border-radius:50%;background:#9b8461}
</style>
${brass}<div class="art"></div><div class="shade"></div><div class="frame"></div>
<div class="copy">
  <p class="brand"><img src="${mark}" alt="">Two-player co-op</p>
  <h1><span class="under">Under</span><span class="name">${lettered('ONE')}${lettered('PANE')}</span></h1>
  <p class="foot"><b>Free in your browser</b><i></i>Online or split screen</p>
</div>`;

// Home-screen icon: the mark on the night ink, with room for iOS to round the corners.
const icon = base + `<style>
body{width:180px;height:180px;display:grid;place-items:center;background:radial-gradient(circle at 50% 35%,#1c2a33,#0a1218 75%)}
img{width:104px;height:116px}
</style><img src="${mark}" alt="">`;

const work = await mkdtemp(join(tmpdir(), 'pane-card-'));
async function shoot(name, html, width, height) {
  const page = join(work, name + '.html'), png = join(work, name + '.png');
  await writeFile(page, html);
  execFileSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
    `--window-size=${width},${height}`, '--virtual-time-budget=2000', '--screenshot=' + png, pathToFileURL(page).href], { stdio: 'ignore' });
  return png;
}
try {
  const cardPng = await shoot('card', card, 1200, 630);
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '84', cardPng, '--out', join(root, 'assets/brand/share-card.jpg')], { stdio: 'ignore' });
  await writeFile(join(root, 'assets/brand/apple-touch-icon.png'), await readFile(await shoot('icon', icon, 180, 180)));
  console.log('Wrote assets/brand/share-card.jpg and assets/brand/apple-touch-icon.png');
} finally {
  await rm(work, { recursive: true, force: true });
}
