import { seatDevices, seatOrderKey, gardenerIndex, keyboardHint, splitPane, type GardenerId } from '../input/seats.ts';
import { serverUrl } from '../online/address.ts';
import { seatSetup, padName } from '../ui/seat-setup.ts';
import { deviceArt } from '../ui/device-art.ts';
import { controlsPage } from '../ui/controls-sheet.ts';
import { pulse } from '../ui/pulse.ts';
import { chapters, titleCard } from '../ui/title-card.ts';
import { applyGrain } from '../ui/grade.ts';
import { letter } from '../ui/lettering.ts';
import { titleGallery } from '../ui/title-gallery.ts';
import { menuPages } from '../ui/menu-pages.ts';
import { savedPreferences } from '../ui/preferences.ts';
import { instrumentPanel } from '../ui/instruments.ts';
import { fieldScene, fieldTake, filmSounds, type JourneyFilm } from '../campaign/expeditions/field-scenes.ts';
import * as T from 'three';
import { createFeedback } from '../audio/feedback.ts';
import { bridgeSolids, landmarks, near, objective } from '../campaign/bridge/crossing.ts';
import { freightSolids, cartObjective } from '../campaign/freight/railway.ts';
import { areaName, expeditionActive } from '../campaign/rooftops/traversal.ts';
import { controlMode, newSession, nextChapter, restartChapter } from '../campaign/session.ts';
import { shutterSolids, shutterObjective } from '../campaign/shutter/footholds.ts';
import { passageBeat, walkingLine } from '../campaign/story.ts';
import { prompts, routes } from '../campaign/workshop-prompts.ts';
import { tickMatch } from '../campaign/match.ts';
import { localInput } from '../input/local.ts';
import { checkpointStore } from '../persistence/checkpoints.ts';
import { moveRig } from '../render/actors.ts';
import { bridgeWorld, drawRain } from '../render/bridge.ts';
import { buildScenes } from '../render/campaign-scene.ts';
import { frameFilm, type Reel } from '../render/cinematics.ts';
import { advanceRun, chapterWon, clockRunning, clockTime, newRunClock, type RunClock, type RunMark } from '../campaign/run-clock.ts';
import { runStore } from '../persistence/run-store.ts';
import { reportEvent } from '../ui/visit.ts';
import { filmDuration, followingReel, reels } from '../campaign/films.ts';
import { creditRoll } from '../ui/credits.ts';
import { placeLogos } from '../ui/logos.ts';
import { graphicsLevel, renderPixelRatio, resolutionGovernor, type Graphics } from '../render/quality.ts';
import { scene, sunlight } from '../render/scenery.ts';
import { campaignHud } from '../ui/hud.ts';

import { get } from '../ui/elements.ts';
import { onlineLobby } from '../online/client.ts';
import { gameAssets } from '../assets/game-assets.ts';
import { neutral } from '../core/player.ts';
import { propFloor } from '../core/collision.ts';
import { followBoom } from '../render/orbit.ts';
import { markerLayer, sighting } from '../render/seat-marker.ts';
import { createMotes } from '../render/motes.ts';
import { chapterCues, chapterMoment } from './chapter-cues.ts';
import { kicked, lens, punch } from '../render/lens.ts';
import { dragLook } from '../input/look.ts';
const stage = get('stage');
let localLeft: GardenerId = 0;
try {
  if (localStorage.getItem(seatOrderKey) === '1') localLeft = 1;
} catch (error) {
  console.warn('Could not read player setup', error);
}
let leftGardener = localLeft;
const screenSide = (role: number) => gardenerIndex(role, leftGardener);
function arrangePanes(left: GardenerId) {
  leftGardener = left;
  stage.dataset.leftGardener = String(left);
}
arrangePanes(localLeft);
applyGrain();
placeLogos();
letter(get('lockup-name'), 'One Pane');
const updateInstruments = instrumentPanel();
const reset = get<HTMLButtonElement>('reset');
const feedback = createFeedback(screenSide);
// Every gameplay cue is heard and seen: the sound plays and the frame glows with it.
type CueName = Parameters<typeof pulse>[0];
let celebrate: ((name: CueName) => void) | null = null;
function cue(name: CueName) {
  feedback.play(name);
  pulse(name);
  celebrate?.(name);
}
const sound = get<HTMLButtonElement>('sound');
sound.addEventListener('click', () => feedback.previewVoice());
const { clearControls, layouts, inputDisplay, views, controls, setCameraMode, resetViews } = localInput(
  () => feedback.enable(),
  () => ready && !frontMenu && !document.hidden && !get<HTMLDialogElement>('voice-consent').open,
);
const updateTitleArt = titleGallery();
const controlsSheet = controlsPage(get('controls-sheet'), () => layouts, () => localLeft);
let graphics: Graphics = 'auto';
let applyGraphics: (() => void) | undefined;
const pages = menuPages(
  savedPreferences(),
  (p) => {
    feedback.setPreferences(p);
    if (graphics !== p.graphics) {
      graphics = p.graphics;
      applyGraphics?.();
    }
    for (const view of views) Object.assign(view, { sensitivity: p.sensitivity / 100 });
  },
  () => feedback.stopPreview(),
  (page) => {
    if (page === 'controls') controlsSheet.draw();
  },
);
const devices = seatDevices(),
  roomDevice = seatDevices();
let roomExplicit = false,
  roomSlots: readonly (Gamepad | null)[] = [];
const roomChoice = get<HTMLButtonElement>('online-device');
const roomArt = get('online-device-art');
let roomArtKey = '';
function roomChoiceText() {
  const d = roomDevice.seats[0];
  network.setInputAvailable(!d.lost);
  const label = d.lost
    ? 'Controller disconnected · choose input'
    : d.slot >= 0
      ? 'Input · ' + d.id
      : 'Input · keyboard';
  if (roomChoice.textContent !== label) roomChoice.textContent = label;
  roomChoice.disabled = d.slot < 0 && !roomSlots.some(Boolean);
  if (get('page-network').hidden) return;
  const pad = roomDevice.pad(0, roomSlots);
  const role = network.frame?.seat ?? network.preferredGardener;
  const key = JSON.stringify([role, pad?.id, layouts[0]]);
  if (key === roomArtKey) return;
  roomArtKey = key;
  roomArt.className = role === 1 ? 'fan' : 'seed';
  roomArt.replaceChildren(deviceArt(0, layouts[0], pad));
}
roomChoice.onclick = () => {
  const available = [-1, ...roomSlots.flatMap((p, i) => (p ? [i] : []))],
    d = roomDevice.seats[0];
  const next =
    d.lost && roomSlots[d.slot] ? d.slot : available[(available.indexOf(d.slot) + 1) % available.length];
  roomExplicit = true;
  roomDevice.claim(0, next, roomSlots);
  clearControls();
  roomChoiceText();
};
function lostRoomPad() {
  clearControls();
  network.input({ ...neutral, dash: false });
  network.command('pause');
}

const seatMenu = seatSetup(devices, layouts, localLeft, (left) => {
  localLeft = left;
  arrangePanes(left);
  clearControls();
  releaseLook?.();
}, () => enterPlay(true));
let restartOnPlay = false;
function openSeats(startOver = false) {
  restartOnPlay = startOver;
  pages.show('seats');
  seatMenu.open();
  get('seat-list').querySelector<HTMLElement>('.role-choices [aria-pressed="true"]')?.focus();
}
get('open-seats').addEventListener('click', () => openSeats());
get('restart-setup').addEventListener('click', () => openSeats(true));
window.addEventListener('gamepaddisconnected', (e) => {
  if (roomDevice.seats[0].slot === e.gamepad.index) {
    roomDevice.disconnect(e.gamepad.index);
    if (network.room) lostRoomPad();
  }
  if (!devices.seats.some((s) => s.slot === e.gamepad.index)) return;
  devices.disconnect(e.gamepad.index);
  recoverDevice();
});
function recoverDevice() {
  clearControls();
  if (network.room) return;
  if (!frontMenu) togglePause();
  openSeats();
}
let session = newSession();
const { readCheckpoint, saveCheckpoint, problem } = checkpointStore(() => session);
let pendingSave = readCheckpoint();
const runs = runStore();
function savedRun() {
  if (!pendingSave) return null;
  try {
    return runs.read();
  } catch (error) {
    console.error('The saved run clock was unreadable, so this run is timed from now', error);
    return null;
  }
}
// The local campaign clock. Online play shows the room's clock instead.
let localRun: RunClock = savedRun() ?? newRunClock(crypto.randomUUID());
let lastRunSave = 0;
get<HTMLInputElement>('local-team').value = runs.team();
function showSplit(chapterMs: number, campaignMs?: number, note = '') {
  const line = get('run-split');
  text(line, `Chapter ${clockTime(chapterMs)}` + (campaignMs === undefined ? '' : ` · Campaign ${clockTime(campaignMs)}`) + (note ? ` · ${note}` : ''));
  line.hidden = false;
}
async function postLocalTimes(run: RunClock, mark: RunMark) {
  const team = runs.team();
  const parts: [string, number][] = [[mark.chapter, mark.ms]];
  if (mark.campaign !== undefined) parts.push(['campaign', mark.campaign]);
  const places: number[] = [];
  for (const [part, timeMs] of parts) {
    const response = await fetch(serverUrl('/api/local-times'), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ runId: run.runId, team, part, timeMs }),
    });
    const body = (await response.json()) as { place?: number; error?: string };
    if (!response.ok || body.place === undefined) throw new Error(body.error ?? 'HTTP ' + response.status);
    places.push(body.place);
  }
  return places;
}
function recordLocalMark(mark: RunMark) {
  const run = localRun;
  showSplit(mark.ms, mark.campaign, 'Posting to the local board…');
  postLocalTimes(run, mark).then(
    (places) => {
      if (run !== localRun) return;
      showSplit(mark.ms, mark.campaign, `Local board #${places[0]}` + (places[1] ? ` · Campaign #${places[1]}` : ''));
    },
    (error: unknown) => {
      console.error('Could not post the local time', error);
      if (run === localRun) showSplit(mark.ms, mark.campaign, 'Not posted: ' + (error instanceof Error ? error.message : String(error)));
    },
  );
}
let reel: Reel | null = 'bridge';
const credits = creditRoll();
let rolledReel: Reel | null = null;
// The chapter whose title card has played; cleared when a chapter restarts so its card plays again.
let carded: string | null = null;
let filmTime = 0;
let rideFilm: JourneyFilm | null = null;
let rideFilmTime = 0;
function finishRideShot() {
  feedback.speech.stop();
  if (rideFilm === 'arrival') {
    session.travelling = false;
    saveCheckpoint();
  }
  rideFilm = null;
  rideFilmTime = 0;
  clearControls();
}
let frontMenu: 'title' | 'pause' | null = 'title';
// The title is usable while the game files download. `ready` means the 3D world is built.
let ready = false;
let playWhenReady: (() => void) | undefined;
let startHeld = false;
let confirmHeld = false;
let menuDirection = 0;
let releaseLook: (() => void) | undefined;
const network = onlineLobby(
  (frame) => {
    const result = get('team-finish');
    result.hidden = !frame.finish;
    if (frame.finish) text(result, `${frame.finish.team} · Rank ${frame.finish.place} at finish · ${clockTime(frame.finish.timeMs)}`);
    const wonChapter = frame.match.session.chapter;
    const split = frame.run.chapters[wonChapter];
    if (chapterWon(frame.match) && split !== undefined) showSplit(split, wonChapter === 'shutter' ? frame.run.ms : undefined);
    stage.dataset.ownSeat = String(frame.seat);
    arrangePanes(frame.leftGardener ?? 0);
    const previousChapter = session.chapter;
    session = frame.match.session;
    reel = frame.match.reel;
    filmTime = frame.match.filmTime;
    rideFilm = frame.match.rideFilm;
    rideFilmTime = frame.match.rideFilmTime;
    if (previousChapter !== session.chapter || reel) get('win').hidden = true;
    const menu = !frame.started ? 'title' : frame.paused ? 'pause' : null;
    if (menu !== frontMenu) {
      frontMenu = menu;
      clearControls();
      releaseLook?.();
      feedback.setPaused(!!menu);
      updateMenu();
      if (!menu) stage.focus();
      else get('win').hidden = true;
    }
    if (menu === 'title') text(get('menu-play'), 'Waiting for partner');
  },
  (reason) => {
    get('team-finish').hidden = true;
    delete stage.dataset.ownSeat;
    arrangePanes(localLeft);
    session = newSession();
    resetPresentation();
    pendingSave = readCheckpoint();
    frontMenu = 'title';
    clearControls();
    releaseLook?.();
    get('win').hidden = true;
    updateMenu();
    if (reason) pages.show('network');
  },
);
const pauseButton = get<HTMLButtonElement>('pause');
function updateMenu() {
  const shown = frontMenu === 'title' && pendingSave && !network.room ? pendingSave : session;
  const { chapter, travelling, passage } = shown;
  updateTitleArt(frontMenu === 'title', pendingSave && !network.room ? chapter : undefined);
  const chapterName = chapters[chapter].title;
  const area = travelling
    ? expeditionActive(passage.district, passage.finale)
      ? areaName(chapter, passage.district)
      : routes[chapter].title
    : chapterName;
  const menu = get('front-menu');
  get('run-timer').hidden ||= frontMenu === 'title';
  pages.show(undefined, false);
  menu.hidden = !frontMenu;
  const loading = get('loading');
  // Before the world is built, play waits behind the loading screen: a local start, or an online room already under way.
  if (!ready && !loading.classList.contains('error')) loading.hidden = !!frontMenu && !playWhenReady;
  document.body.classList.toggle('in-menu', !!frontMenu);
  document.body.classList.toggle('title-screen', frontMenu === 'title');
  letter(get('menu-title'), frontMenu === 'title' ? 'Under One Pane' : 'Paused');
  const menuChapter = get('menu-chapter');
  menuChapter.hidden = frontMenu !== 'pause';
  text(menuChapter, frontMenu === 'pause' ? area : '');
  const objectiveLine = travelling
    ? prompts(passage)[0]
    : chapter === 'bridge'
      ? objective(shown.state)[1]
      : chapter === 'cart'
        ? cartObjective(shown.cart)[1]
        : shutterObjective(shown.shutter)[1];
  const line = get('menu-line');
  const message = (!network.room && problem()) || (frontMenu === 'pause' ? objectiveLine
    : frontMenu === 'title' && pendingSave && !network.room ? `Checkpoint · ${area}` : '');
  text(line, message);
  line.hidden = !message;
  text(
    get('menu-play'),
    frontMenu === 'title'
      ? pendingSave
        ? 'Continue from checkpoint'
        : 'Play locally'
      : 'Resume game',
  );
  get('online').hidden = frontMenu === 'pause' && !network.room;
  pauseButton.disabled = !ready || frontMenu === 'title';
  get('open-seats').hidden = frontMenu !== 'pause' || !!network.room;
  get('open-restart').hidden = frontMenu !== 'title' || !pendingSave || !!network.room;
  get('open-network').hidden = frontMenu === 'pause' && !network.room;
  get('main-title').hidden = frontMenu !== 'pause' || !!network.room;
  if (frontMenu === 'title' && (network.room || new URLSearchParams(location.search).has('room'))) pages.show('network', false);
  reset.disabled = !ready || frontMenu === 'title';
  if (frontMenu && loading.hidden) (pages.active ? get('page-back') : get('menu-play')).focus();
}
function enterPlay(configured = false) {
  if (network.busy) return;
  if (network.room) {
    if (roomDevice.seats[0].lost) {
      pages.show('network');
      return;
    }
    if (network.frame?.paused) network.command('resume');
    return;
  }
  if (!configured && (frontMenu === 'title' || devices.seats.some((d) => d.lost))) {
    openSeats();
    return;
  }
  if (!ready) {
    playWhenReady = () => enterPlay(true);
    updateMenu();
    return;
  }
  const freshRun = frontMenu === 'title' && (!pendingSave || restartOnPlay);
  if (frontMenu === 'title') {
    const team = get<HTMLInputElement>('local-team').value.trim().replace(/\s+/g, ' ');
    runs.saveTeam(team);
    if (freshRun) localRun = newRunClock(crypto.randomUUID());
    runs.save(localRun);
    reportEvent('local-start');
  }
  if (frontMenu === 'title' && pendingSave && restartOnPlay) {
    session = newSession();
    pendingSave = null;
    resetPresentation();
    saveCheckpoint(true);
    get('win').hidden = true;
  } else if (frontMenu === 'title' && pendingSave) {
    session = pendingSave;
    reel = null;
    rideFilm = null;
    pendingSave = null;
  }
  restartOnPlay = false;
  feedback.enable();
  feedback.setPaused(false);
  feedback.effect('ui-confirm');
  frontMenu = null;
  clearControls();
  updateMenu();
  stage.focus();
}
function togglePause() {
  if (!ready || frontMenu === 'title') return;
  if (frontMenu) {
    enterPlay();
    return;
  }
  if (network.room) {
    network.command('pause');
    return;
  }
  feedback.effect('ui-pause');
  frontMenu = 'pause';
  releaseLook?.();
  clearControls();
  feedback.setPaused(true);
  updateMenu();
}
get('main-title').addEventListener('click', () => {
  saveCheckpoint();
  runs.save(localRun);
  pendingSave = readCheckpoint();
  frontMenu = 'title';
  clearControls();
  updateMenu();
});
get('menu-play').addEventListener('click', () => enterPlay());
pauseButton.addEventListener('click', togglePause);
window.addEventListener('keydown', (e) => {
  if (e.repeat || get<HTMLDialogElement>('voice-consent').open) return;
  if (frontMenu && pages.active && (e.code === 'Escape' || e.code === 'KeyP')) {
    e.preventDefault();
    pages.back();
    return;
  }
  if (e.target instanceof HTMLInputElement) return;
  if (e.code === 'KeyP' || (e.code === 'Escape' && !reel && !rideFilm)) togglePause();
});
// The end card has two choices; confirm presses whichever one has focus.
function winAction() {
  const focused = document.activeElement;
  if (focused instanceof HTMLButtonElement && get('win').contains(focused)) focused.click();
  else get('again').click();
}
function skipFilm() {
  feedback.speech.stop();
  if (network.room) {
    network.command('skip');
    return;
  }
  if (rideFilm) finishRideShot();
  reel = reel && followingReel(reel);
  filmTime = 0;
  clearControls();
}
get('skip').addEventListener('click', skipFilm);
window.addEventListener('keydown', (e) => {
  if (!get<HTMLDialogElement>('voice-consent').open && !frontMenu && e.code === 'Escape' && (reel || rideFilm)) skipFilm();
});
function resetPresentation() {
  feedback.speech.stop();
  resetViews();
  rideFilm = null;
  rideFilmTime = 0;
  reel = session.chapter;
  filmTime = 0;
  carded = null;
}
function restart() {
  frontMenu = null;
  feedback.setPaused(false);
  updateMenu();
  resetPresentation();
  session = restartChapter(session);
  clearControls();
  get('win').hidden = true;
  stage.focus();
}
reset.addEventListener('click', () => {
  if (network.room) {
    network.command('restart');
    return;
  }
  restart();
  saveCheckpoint();
});
get('to-title').addEventListener('click', () => {
  // The campaign is over: the next game starts fresh from the bridge.
  session = newSession();
  resetPresentation();
  saveCheckpoint(true);
  pendingSave = null;
  get('win').hidden = true;
  frontMenu = 'title';
  clearControls();
  updateMenu();
});
get('again').addEventListener('click', () => {
  if (network.room) {
    network.command('next');
    return;
  }
  const next = nextChapter(session);
  if (next === session) return;
  session = next;
  resetPresentation();
  saveCheckpoint(session.chapter === 'bridge');
  clearControls();
  get('win').hidden = true;
  stage.focus();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && ready && !frontMenu) {
    if (network.room) {
      clearControls();
      network.input({ ...neutral, dash: false });
    } else togglePause();
  }
});
stage.addEventListener('pointerdown', (e) => {
  feedback.enable();
  if (e.target instanceof HTMLCanvasElement) stage.focus();
});

const { text, updateHud, showInputs } = campaignHud(
  () => session,
  () => !!reel,
  inputDisplay,
  () => network.frame?.seat,
  (i, word, pad) => {
    const row = network.frame ? 0 : screenSide(i),
      layout = layouts[row];
    if (pad) {
      const bind = word === 'RT' ? layout.buttons[0] : layout.buttons[1];
      return bind === 7 ? 'RT' : bind === 0 ? 'A' : padName(bind);
    }
    return keyboardHint(word, i, layout);
  },
);
function loadingError(message: string) {
  const screen = get('loading');
  screen.hidden = false;
  screen.classList.add('error');
  text(get('loading-status'), message);
  get('retry-loading').hidden = false;
  get('retry-loading').focus();
}
get('retry-loading').addEventListener('click', () => location.reload());

async function start() {
  const progress = get<HTMLProgressElement>('loading-progress');
  const assets = gameAssets();
  const titleProgress = get<HTMLProgressElement>('asset-progress');
  const megabytes = (bytes: number) => Math.round(bytes / 1e6);
  get('asset-status').hidden = false;
  const stopWatching = assets.onProgress((received, total) => {
    const line = `Downloading the greenhouse · ${megabytes(received)} of ${megabytes(total)} MB`;
    for (const bar of [progress, titleProgress]) {
      bar.max = total;
      bar.value = received;
    }
    text(get('loading-status'), line);
    text(get('asset-text'), line);
    network.worldLoading(line);
  });
  await assets.ready;
  stopWatching();
  progress.max = titleProgress.max = assets.ids('model-').length + 2;
  progress.value = titleProgress.value = 0;
  text(get('asset-text'), 'Building the rooftops…');
  network.worldLoading('Building the rooftops…');
  text(get('loading-status'), 'Loading the gardeners and rooftops…');
  const {
    actors,
    deliveryView,
    railWorld,
    shutterWorld,
    passageView,
    stageDetails,
    neighborhoodWeather,
    skyOrigin,
    animate,
  } = await buildScenes(
    () => (titleProgress.value = ++progress.value),
    () => text(get('loading-status'), 'Lighting the greenhouse…'),
  );
  const filmCamera = new T.PerspectiveCamera(43, 1, 0.05, 100);
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.setScalar(graphicsLevel(graphics).shadow);
  Object.assign(sunlight.shadow.camera, { left: -10, right: 10, top: 7, bottom: -7, near: 0.3, far: 34 });
  sunlight.shadow.camera.updateProjectionMatrix();
  sunlight.shadow.normalBias = 0.018;
  sunlight.shadow.bias = -0.00035;
  for (const root of [bridgeWorld, railWorld.group, shutterWorld.group, ...actors.map((a) => a.rig)]) {
    root.traverse((o) => {
      if (o instanceof T.Mesh && !o.material.transparent) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
  }
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.93;
  renderer.setScissorTest(true);
  get('view').append(renderer.domElement);
  const cameras = [new T.PerspectiveCamera(48, 1, 0.1, 85), new T.PerspectiveCamera(48, 1, 0.1, 85)];
  cameras.forEach((camera, seat) => camera.layers.enable(markerLayer(seat)));
  const motes = createMotes(scene),
    gardenerAt = new T.Vector3();
  let punchAge = Infinity,
    punchPower = 0;
  const stillCamera = matchMedia('(prefers-reduced-motion: reduce)');
  celebrate = (name) => {
    if (name === 'retry') return;
    const big = name === 'finish';
    punchAge = 0;
    // The lens punch is camera motion: leave it out for players who ask for reduced motion.
    punchPower = stillCamera.matches ? 0 : big ? 1 : 0.55;
    // Burst where each player last saw their gardener, in whichever scene that was.
    const now = performance.now();
    for (const seat of [0, 1]) {
      const shown = sighting(seat, now, gardenerAt);
      if (!shown) continue;
      motes.attach(shown);
      motes.burst({ x: gardenerAt.x, y: gardenerAt.y + 0.45, z: gardenerAt.z }, big ? 80 : 36);
    }
  };
  const booms = [followBoom(), followBoom()];
  let bridgeWatch = 0, bridgeReveal = 0;
  const cameraCenters = [-4.1, -3.9];
  let width = 0,
    height = 0;
  const governor = resolutionGovernor();
  function resizeView() {
    width = Math.max(2, get('view').clientWidth);
    height = Math.max(2, get('view').clientHeight);
    const ratio = renderPixelRatio(width, height, window.devicePixelRatio, graphicsLevel(graphics).pixels, graphics === 'auto' ? governor.scale : 1);
    renderer.setDrawingBufferSize(width, height, ratio);
  }
  applyGraphics = () => {
    const size = graphicsLevel(graphics).shadow;
    if (sunlight.shadow.mapSize.x !== size) {
      // The shadow map is rebuilt at the new size on the next frame.
      sunlight.shadow.map?.dispose();
      sunlight.shadow.map = null;
      sunlight.shadow.mapSize.setScalar(size);
    }
    governor.reset();
    resizeView();
  };
  new ResizeObserver(resizeView).observe(stage);
  window.addEventListener('resize', resizeView);
  const gl = renderer.domElement;
  releaseLook = dragLook(
    gl,
    views,
    (role) =>
      !frontMenu &&
      !reel &&
      !rideFilm &&
      get('win').hidden &&
      controlMode(session, role) !== 'fixed',
    () => network.frame?.seat,
    screenSide,
  );
  const target = new T.Vector3();
  window.addEventListener('blur', () => network.input({ ...neutral, dash: false }));
  gl.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    clearControls();
    reset.disabled = true;
    loadingError('The graphics connection was lost. Reload to return to your checkpoint.');
  });
  progress.value++;
  get('loading').hidden = true;
  get('asset-status').hidden = true;
  ready = true;
  network.worldLoading(null);
  updateMenu();
  const waiting = playWhenReady;
  playWhenReady = undefined;
  waiting?.();

  let menuHorizontal = 0,
    backHeld = false;
  let previous = performance.now();
  let activeChapter = session.chapter;
  const sceneSounds = filmSounds();
  const dip = get('scene-dip'), connection = get('connection');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let lastScene = '', sceneAge = Infinity;
  let previousRemote: typeof session | undefined;
  const openingLocation = get('opening-location');
  renderer.setAnimationLoop((ms) => {
    const dt = Math.max(0, Math.min(0.05, (ms - previous) / 1000));
    // Auto quality judges only frames of play, where both views render.
    if (graphics === 'auto' && !frontMenu && !document.hidden && governor.frame(ms - previous)) resizeView();
    previous = ms;
    const seconds = ms / 1000;
    const slots = Array.from(navigator.getGamepads?.() ?? []);
    roomSlots = slots;
    if (!roomExplicit && roomDevice.seats[0].slot < 0) {
      const first = slots.findIndex(Boolean);
      if (first >= 0) roomDevice.claim(0, first, slots);
    }
    if (roomDevice.poll(slots) && network.room) lostRoomPad();
    roomChoiceText();
    if (devices.poll(slots) && !network.room) recoverDevice();
    const capturing = seatMenu.update(slots);
    const pads = slots.filter((pad): pad is Gamepad => pad !== null);
    if (capturing) {
      confirmHeld = pads.some((p) => p.buttons[0]?.pressed);
      startHeld = pads.some((p) => p.buttons[9]?.pressed);
      backHeld = pads.some((p) => p.buttons[1]?.pressed);
      return;
    }
    const pressStart = pads.some((p) => p.buttons[9]?.pressed);
    const startEdge = pressStart && !startHeld;
    startHeld = pressStart;
    const confirm = pads.some((p) => p.buttons[0]?.pressed);
    const confirmEdge = confirm && !confirmHeld;
    confirmHeld = confirm;
    const backPressed = pads.some((p) => p.buttons[1]?.pressed);
    const backEdge = backPressed && !backHeld;
    backHeld = backPressed;
    const consent = get<HTMLDialogElement>('voice-consent');
    if (consent.open) {
      const buttons = Array.from(consent.querySelectorAll('button'));
      const direction = pads.some(p => Math.abs(p.axes[0]) > .65 || Math.abs(p.axes[1]) > .65 || p.buttons.slice(12,16).some(b => b.pressed));
      if (direction && !menuDirection) buttons.find(b => b !== document.activeElement)?.focus();
      menuDirection = Number(direction);
      if (backEdge) consent.close('off');
      else if (confirmEdge && document.activeElement instanceof HTMLButtonElement) document.activeElement.click();
      clearControls();
      network.input({ ...neutral, dash: false });
      return;
    }
    if (frontMenu && pages.active && backEdge) pages.back();
    const horizontal = pads.some((p) => p.buttons[14]?.pressed || p.axes[0] < -0.68)
      ? -1
      : pads.some((p) => p.buttons[15]?.pressed || p.axes[0] > 0.68)
        ? 1
        : 0;
    const focused = document.activeElement;
    if (
      frontMenu &&
      pages.active === 'settings' &&
      horizontal &&
      horizontal !== menuHorizontal &&
      focused instanceof HTMLInputElement &&
      focused.type === 'range'
    ) {
      if (horizontal > 0) focused.stepUp();
      else focused.stepDown();
      focused.dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (pages.active === 'seats' && horizontal && horizontal !== menuHorizontal &&
        focused instanceof HTMLButtonElement && focused.closest('.role-choices')) {
      const choice = horizontal > 0 ? focused.nextElementSibling : focused.previousElementSibling;
      if (choice instanceof HTMLButtonElement) choice.focus();
    }
    menuHorizontal = horizontal;
    const direction = pads.some((p) => p.buttons[12]?.pressed || p.axes[1] < -0.65)
      ? -1
      : pads.some((p) => p.buttons[13]?.pressed || p.axes[1] > 0.65)
        ? 1
        : 0;
    const choosing = frontMenu ? get('front-menu') : get('win').hidden ? null : get('win');
    if (choosing && direction !== 0 && direction !== menuDirection) {
      const items = Array.from(
        choosing.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),summary'),
      ).filter((el) => el.offsetParent);
      const current = items.findIndex((el) => el === document.activeElement);
      items[(Math.max(0, current) + direction + items.length) % items.length]?.focus();
    }
    menuDirection = direction;
    if (confirmEdge && !startEdge) {
      if (
        frontMenu &&
        document.activeElement instanceof HTMLElement &&
        get('front-menu').contains(document.activeElement)
      )
        document.activeElement.click();
      else if (!get('win').hidden) winAction();
    }
    if (startEdge) {
      if (frontMenu && pages.active === 'seats') get<HTMLButtonElement>('seats-play').click();
      else if (frontMenu && pages.active) pages.back();
      else if (frontMenu) enterPlay();
      else if (!get('win').hidden) winAction();
      else if (reel || rideFilm) skipFilm();
      else togglePause();
    }
    const { chapter, state, cart, shutter, passage } = session;
    if (frontMenu) {
      if (frontMenu === 'title') { lastScene = ''; sceneAge = Infinity; }
      return;
    }
    const finished =
      session.passage.won &&
      (chapter === 'bridge' ? state.won : chapter === 'cart' ? cart.won : shutter.won);
    if (!reel && !rideFilm && !session.travelling && !finished && carded !== chapter) {
      carded = chapter;
      titleCard(chapter);
      feedback.bell(0, 1);
      feedback.bell(1, 0);
    }
    // A card still on screen when the chapter is won early gives way to the travel and films that follow.
    const card = get('title-card');
    if (!card.hidden && (reel || rideFilm || session.travelling)) card.hidden = true;
    motes.update(dt);
    punchAge += dt;
    lens.scale = 1 - 0.067 * punchPower * punch(punchAge);
    const usingCart = chapter === 'cart';
    const usingShutter = chapter === 'shutter';
    const usingBridge = chapter === 'bridge';
    const progress = usingCart ? cart : usingShutter ? shutter : state;
    if (activeChapter !== chapter) {
      const active = progress;
      cameraCenters[0] = active.seed.x * 0.96;
      cameraCenters[1] = active.fan.x * 0.96;
      activeChapter = chapter;
    }
    bridgeWorld.visible = usingBridge;
    railWorld.group.visible = usingCart;
    shutterWorld.group.visible = usingShutter;
    neighborhoodWeather(seconds, skyOrigin, 0, usingShutter && shutter.secured, dt);
    drawRain(seconds, usingShutter && shutter.secured);
    const remote = network.frame;
    const before = remote && previousRemote?.chapter === chapter ? previousRemote : session;
    previousRemote = remote ? session : undefined;
    const deliveryPhase = before.delivery.phase;
    const was = chapterMoment(before, chapter);
    const oldGrowth = was.growth,
      hadWon = was.won;
    const events = before.passage.events,
      faults = before.passage.faults;
    const [lowStrike, highStrike] = before.passage.district.field.music.strikes;
    const localPads = devices.seats.map((_, i) => devices.pad(i, slots) ?? null);
    const sample = (seat: 0 | 1) => {
      const side = screenSide(seat);
      const mode = controlMode(session, seat);
      setCameraMode(seat, mode);
      if (remote && remote.seat !== seat) return { ...neutral, action: remote.actions[seat] };
      const canLook = !reel && !rideFilm && get('win').hidden && mode !== 'fixed';
      return controls(
        seat,
        remote ? [roomDevice.pad(0, slots) ?? null] : localPads,
        dt,
        mode === 'walk',
        canLook && (mode === 'walk' || mode === 'roof'),
        remote ? 0 : side,
        canLook,
        !!remote,
        mode === 'roof',
        !!remote || devices.seats[side].slot < 0,
        !reel && !rideFilm && seat === 1
          ? mode === 'flight'
            ? 'perch'
            : !session.travelling &&
                chapter === 'bridge' &&
                !state.latched &&
                state.growth === 1 &&
                near(state.fan, landmarks.fan, 0.95)
              ? 'fan'
              : ''
          : '',
      );
    };
    const seedInput = sample(0),
      fanInput = sample(1);
    if (!card.hidden && [seedInput, fanInput].some(c => c.action || c.jump || Math.hypot(c.x, c.z) > .12))
      card.classList.add('dismissed');
    showInputs(seedInput, fanInput);
    if (remote) {
      const own = remote.seat === 0 ? seedInput : fanInput;
      network.input({ ...own, dash: views[remote.seat].held });
    }
    if (!remote) {
      const oldRide = rideFilm;
      const match = { session, reel, filmTime, rideFilm, rideFilmTime };
      const counted = clockRunning(localRun, match);
      tickMatch(match, seedInput, fanInput, dt);
      ({ reel, filmTime, rideFilm, rideFilmTime } = match);
      const mark = advanceRun(localRun, match, counted, dt * 1000);
      if (mark) recordLocalMark(mark);
      if (mark || ms - lastRunSave > 3000) {
        runs.save(localRun);
        lastRunSave = ms;
      }
      if ((rideFilm && oldRide !== rideFilm) || (oldRide === 'arrival' && !rideFilm)) saveCheckpoint();
      if (usingShutter && ((!hadWon && shutter.won) || session.delivery.phase !== deliveryPhase))
        saveCheckpoint();
      if (rideFilm !== oldRide) clearControls();
    }
    const clock = remote ? remote.run : { ms: localRun.ms, chapterMs: localRun.ms - localRun.chapterStart };
    text(get('run-total'), clockTime(clock.ms));
    text(get('run-chapter'), 'Chapter ' + clockTime(clock.chapterMs));
    get('run-timer').hidden = false;
    feedback.world(session, [seedInput, fanInput], !!reel || !!rideFilm, seconds);
    updateInstruments(session);
    const cinema = get('cinema');
    if (!reel && !rideFilm && !session.travelling) feedback.speech.stop();
    stage.classList.toggle('filming', !!reel || !!rideFilm);
    cinema.hidden = !reel && !rideFilm;
    openingLocation.hidden = reel !== 'bridge' || filmTime >= reels.bridge[0].duration;
    // The closing film carries the credits, and opens on both gardeners' motifs at once.
    credits.update(reel === 'closing' ? filmTime / filmDuration('closing') : null);
    if (reel === 'closing' && rolledReel !== 'closing') {
      void feedback.motif(0);
      void feedback.motif(1);
    }
    rolledReel = reel;
    // Chapter cues run before the travel branch: winning the bridge or securing the shutter
    // starts the next leg in the same frame, and their cue still has to land.
    for (const earned of chapterCues(chapter, was, chapterMoment(session, chapter))) {
      cue(earned);
      if (earned === 'grow') feedback.effect('tool-seed-fire', 0);
      if (earned === 'secure' && usingBridge) feedback.motif(1);
    }
    if (usingBridge && oldGrowth < 1 && state.growth === 1) feedback.motif(0);
    const onLanding = usingShutter && shutter.won && passage.won;
    const reason = reel || rideFilm ? '' : session.travelling ? passageBeat(passage)
      : onLanding ? 'The storm has passed. Mrs. Sen’s planter is waiting on the landing.'
      : passage.won && usingCart ? 'The signals are lit again. Bring the last wagon into shelter.'
      : passage.won && usingShutter ? 'The water is out. Meet at the catch to finish closing the shelter.' : '';
    const sceneKey = chapter + '/' + (reel || rideFilm || reason || (passage.won ? 'return' : 'approach'));
    if (sceneKey !== lastScene) {
      sceneAge = lastScene ? 0 : reason ? 0.68 : Infinity;
      lastScene = sceneKey;
      connection.textContent = reason;
    } else sceneAge += dt;
    const holdFrame = !reducedMotion.matches && sceneAge < 0.2;
    const opacity = holdFrame ? sceneAge / 0.2 : 1 - (sceneAge - 0.2) / 0.48;
    dip.hidden = reducedMotion.matches || opacity <= 0;
    if (!dip.hidden) dip.style.opacity = String(T.MathUtils.smoothstep(opacity, 0, 1));
    connection.hidden = !reason || sceneAge < 0.2 || sceneAge > 7;
    if (!connection.hidden)
      connection.style.opacity = String(T.MathUtils.smoothstep(sceneAge, 0.2, 0.68) * (1 - T.MathUtils.smoothstep(sceneAge, 6.3, 7)));
    const keeperBeat = 0.68;
    const showingKeeper = usingShutter && rideFilm === 'launch' && rideFilmTime < keeperBeat;
    if (session.travelling && !showingKeeper) {
      if (!width || !height) return;
      if (rideFilm) {
        const sequence = fieldScene(rideFilm, chapter);
        if (sequence) {
          const { shot, t } = fieldTake(sequence, rideFilmTime);
          feedback.speech.say(shot.line, t * shot.seconds);
          for (const cue of sceneSounds(sequence, rideFilmTime)) feedback.effect(cue.id, cue.side, cue.gain);
          text(get('caption'), shot.line);
          if (!holdFrame) passageView.draw(passage, renderer, width, height, dt, {
            entry: false,
            t: 0,
            sequence,
            time: rideFilmTime,
          });
          return;
        }
        const launch = rideFilm === 'launch';
        text(get('caption'), launch ? routes[chapter].intro : routes[chapter].outro);
        text(get('chapter'), routes[chapter].title);
        text(get('objective'), prompts(passage)[0]);
        const entryTime = launch && usingShutter
          ? (rideFilmTime - keeperBeat) / (4.8 - keeperBeat)
          : rideFilmTime / 4.8;
        if (!holdFrame) passageView.draw(passage, renderer, width, height, dt, { entry: launch, t: entryTime });
        return;
      }
      sceneSounds();
      const music = passage.district.field.music;
      if (music.strikes[0] !== lowStrike) feedback.bell(0, music.keys[0]);
      if (music.strikes[1] !== highStrike) feedback.bell(1, music.keys[1]);
      const [objective, seedHint, fanHint] = prompts(passage);
      text(
        get('chapter'),
        expeditionActive(passage.district, passage.finale)
          ? areaName(chapter, passage.district)
          : routes[chapter].title,
      );
      text(get('objective'), objective);
      text(get('seed-hint'), seedHint);
      text(get('fan-hint'), fanHint);
      const expedition = passage.district;
      const line = expeditionActive(expedition, passage.finale) ? walkingLine(chapter, expedition.stage, expedition.clock) : '';
      feedback.speech.say(line, Math.max(0, expedition.clock - 0.55));
      text(get('story'), line);
      get('opening-meter').hidden = true;
      document.querySelectorAll('.steps i').forEach((el) => el.classList.remove('done', 'current'));
      if (passage.events > events) {
        if (!music.active) cue('checkpoint');
        if (!remote && !passage.won) saveCheckpoint();
      }
      if (passage.faults > faults) cue('retry');
      if (!holdFrame) passageView.draw(
        network.displayedSession()?.passage ?? passage,
        renderer,
        width,
        height,
        dt,
        undefined,
        views,
        [seedInput.action, fanInput.action],
        leftGardener,
      );
      return;
    }
    get('music-roll').hidden = true;
    if (usingShutter && shutter.won && passage.won && reel !== 'closing') {
      if (deliveryPhase !== 'received' && session.delivery.phase === 'received') cue('finish');
      updateHud(4, 'Return the beans.');
      if (reel === 'dawn') {
        const shot = frameFilm(reel, filmTime, filmCamera);
        feedback.speech.say(shot.line, shot.elapsed);
        text(get('caption'), shot.line);
      }
      if (!holdFrame && width && height)
        deliveryView(
          session.delivery,
          renderer,
          width,
          height,
          views,
          dt,
          seconds,
          reel === 'dawn' ? filmTime : null,
          leftGardener,
        );
      return;
    }
    stageDetails(chapter, reel, filmTime, seconds, shutter.secured);
    animate(chapter, state, cart, shutter, reel, filmTime, seconds, dt, oldGrowth);
    const drawn =
      network.displayedSession()?.[usingBridge ? 'state' : chapter === 'cart' ? 'cart' : 'shutter'] ??
      progress;
    const players = [drawn.seed, drawn.fan];
    players.forEach((p, i) => moveRig(actors[i], p, seconds, !reel && (i ? fanInput : seedInput).action, dt));
    actors.forEach((a) => {
      a.prop.visible = reel !== 'dawn';
    });
    if (reel === 'closing') actors.forEach((actor, i) => (actor.rig.rotation.y = i ? Math.PI : 0));
    if (reel === 'dawn') {
      actors.forEach((actor, i) => {
        actor.rig.rotation.y = i ? Math.PI : 0;
        const kneel = T.MathUtils.smoothstep(filmTime, 0, 1.6) * (1 - T.MathUtils.smoothstep(filmTime, 4, 6));
        actor.body.rotation.x = 0.21 * kneel;
        actor.body.position.y -= 0.1 * kneel;
        actor.tool.value = kneel;
      });
    }
    updateHud(
      ...(usingCart ? cartObjective(cart) : usingShutter ? shutterObjective(shutter) : objective(state)),
    );
    if (holdFrame || !width || !height) return;
    if (reel) {
      const { line, elapsed } = frameFilm(reel, filmTime, filmCamera);
      feedback.speech.say(line, elapsed);
      text(get('caption'), line);
      filmCamera.aspect = width / height;
      filmCamera.updateProjectionMatrix();
      renderer.setViewport(0, 0, width, height);
      renderer.setScissor(0, 0, width, height);
      renderer.render(scene, filmCamera);
      return;
    }
    const solids = usingBridge
      ? bridgeSolids(state)
      : usingCart
        ? freightSolids(cart)
        : shutterSolids(shutter);
    players.forEach((p, i) => {
      const floor = propFloor(solids, p, usingBridge ? -Infinity : 0);
      const shadow = actors[i].shadow;
      shadow.visible = Number.isFinite(floor) && p.y - floor < 3;
      if (shadow.visible) {
        shadow.position.set(p.x, floor + 0.012, p.z);
        shadow.material.opacity = 0.34 / (1 + 0.8 * Math.max(0, p.y - floor));
      }
    });
    bridgeWatch = T.MathUtils.damp(bridgeWatch, usingBridge && state.blowing ? 1 : 0, 4.1, dt);
    // Frame the growing tip above the planter, then settle into the crossing.
    bridgeReveal = T.MathUtils.damp(bridgeReveal,
      usingBridge && !state.latched ? 1 - T.MathUtils.smoothstep(state.bend, .58, 1) : 0, 5, dt);
    cameras.forEach((camera, i) => {
      const { x: paneX, width: paneWidth } = splitPane(width, i, leftGardener);
      const p = players[i];
      const watch = i === 1 ? bridgeWatch : 0;
      const v = views[i];
      const reveal = bridgeReveal * (1 - T.MathUtils.smoothstep(Math.hypot(v.yaw, v.pitch), .08, .85))
        * T.MathUtils.smoothstep(p.x, -7, -5.3);
      const rise = reveal * T.MathUtils.smoothstep(state.growth, .03, .92);
      const focusX = p.x + reveal * (i ? .92 : 1.18) +
        (1 - reveal) * watch * Math.min(3.7, Math.max(0, state.seed.x - p.x) * 0.48 + 0.53);
      cameraCenters[i] += (focusX * 0.96 - cameraCenters[i]) * Math.min(1, dt * 4);
      const x = cameraCenters[i];
      const frameDistance = (paneWidth / height < 0.72 ? 8.3 : 5.9) + watch * 1.72 * (1 - reveal) + rise * 2.68;
      const rad = frameDistance * Math.cos(v.pitch);
      camera.position.set(
        x + Math.sin(v.yaw) * rad - 0.55 - reveal * (i ? 2.9 : 3.55),
        2.55 + p.y * 0.45 + frameDistance * Math.sin(v.pitch) + rise * .9,
        p.z + rad * Math.cos(v.yaw),
      );
      target.set(focusX, p.y + 0.68 + rise * 1.31, p.z * (1 - watch * 0.39 - reveal * .35));
      booms[i](camera, target, solids, dt);
      camera.aspect = paneWidth / height;
      camera.fov = kicked(48);
      camera.updateProjectionMatrix();
      renderer.setViewport(paneX, 0, paneWidth, height);
      renderer.setScissor(paneX, 0, paneWidth, height);
      renderer.render(scene, camera);
    });
  });
}
updateMenu();
start().catch((error: unknown) => {
  console.error('Under One Pane failed to initialize', error);
  loadingError(error instanceof Error ? error.message : String(error));
  text(get('objective'), 'The rooftop could not load.');
});
