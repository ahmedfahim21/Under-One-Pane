import assert from 'node:assert/strict';
import test from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { copyFile, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@colyseus/sdk';
import { createServer } from '../server/game.ts';
import { newMatch, tickMatch, finishFilm, chapterCommand } from '../src/campaign/match.ts';
import { neutral } from '../src/core/player.ts';

function observe(room) {
  const state = { frame: undefined };
  room.onMessage('frame', (frame) => {
    state.frame = frame;
  });
  room.send('ready');
  return state;
}
async function until(condition) {
  const end = Date.now() + 3000;
  while (!condition() && Date.now() < end) await wait(15);
  assert.ok(condition(), String(condition));
}

test('two real WebSocket clients share one campaign, with assigned seats, a two-player limit and replacement', async () => {
  // The page is served beside its share card, as in a build.
  const dir = await mkdtemp(join(tmpdir(), 'pane-online-'));
  const fixture = join(dir, 'index.html');
  await copyFile(fileURLToPath(new URL('../src/ui/index.html', import.meta.url)), fixture);
  await writeFile(join(dir, 'share-card.jpg'), 'card');
  const server = createServer(fixture, ':memory:');
  await server.listen(0, '127.0.0.1');
  const url = 'http://127.0.0.1:' + server.transport.server.address().port;
  const rooms = [];
  try {
    assert.deepEqual(await (await fetch(url + '/health')).json(), { status: 'ok' });
    assert.match(await (await fetch(url)).text(), /id="create-room"/);
    const client = new Client(url),
      host = await client.create('greenhouse');
    rooms.push(host);
    const a = observe(host);
    await until(() => a.frame?.count === 1);
    assert.equal(a.frame.seat, 0);
    assert.deepEqual(a.frame.match, newMatch());
    const guest = await new Client(url).joinById(host.roomId);
    rooms.push(guest);
    const b = observe(guest);
    await until(() => a.frame?.count === 2 && b.frame?.count === 2);
    assert.equal(b.frame.seat, 1);
    await assert.rejects(() => new Client(url).joinById(host.roomId));
    const calls = [[], []], signals = [], stops = [];
    host.onMessage('voice-start', message => calls[0].push(message));
    guest.onMessage('voice-start', message => calls[1].push(message));
    guest.onMessage('voice-signal', message => signals.push(message));
    guest.onMessage('voice-stop', () => stops.push(true));
    host.send('voice-join');
    await wait(35);
    assert.deepEqual(calls, [[], []]);
    guest.send('voice-join');
    await until(() => calls[0].length === 1 && calls[1].length === 1);
    const call = calls[0][0].call;
    assert.deepEqual(calls[0][0], { call, offerer: true, iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }] });
    assert.deepEqual(calls[1][0], { ...calls[0][0], offerer: false });
    const signal = { kind: 'offer', sdp: 'v=0\r\n' };
    host.send('voice-signal', { call: call - 1, signal });
    host.send('voice-signal', { call, signal: { ...signal, sdp: 'bad' } });
    host.send('voice-signal', { call, signal: { ...signal, extra: 'ignored' } });
    await until(() => signals.length > 0);
    assert.deepEqual(signals, [{ call, signal }]);
    host.send('voice-leave');
    await until(() => stops.length === 1);
    host.send('voice-join');
    await until(() => calls[0].length === 2 && calls[1].length === 2);
    assert.ok(calls[0][1].call > call);
    host.send('voice-leave');
    guest.send('voice-leave');
    host.send('lobby-ready', true);
    await until(() => a.frame.ready[a.frame.seat]);
    assert.equal(a.frame.started, false);
    host.send('command', 'skip');
    await wait(70);
    assert.deepEqual(a.frame.match, newMatch());
    guest.send('lobby-ready', true);
    await until(() => a.frame.started && b.frame.started);
    host.send('command', 'skip');
    await until(() => a.frame.match.reel === null && b.frame.match.reel === null);
    const start = structuredClone(a.frame.match.session.state);
    guest.send('input', { ...neutral, x: 999, dash: true });
    await wait(120);
    assert.deepEqual(a.frame.match.session.state, start);
    guest.send('input', { ...neutral, x: 1, dash: false, seat: 0 });
    await until(() => a.frame.match.session.state.fan.x > start.fan.x + 0.25);
    guest.send('command', 'pause');
    await until(() => a.frame.paused && b.frame.paused);
    assert.deepEqual(a.frame.match, b.frame.match);
    assert.deepEqual(a.frame.match.session.state.seed, start.seed);
    const paused = structuredClone(a.frame.match);
    guest.send('input', { ...neutral, z: 1, dash: true });
    await wait(100);
    assert.deepEqual(a.frame.match, paused);
    host.send('command', 'resume');
    await until(() => !a.frame.paused && !b.frame.paused);
    guest.reconnection.minUptime = 0;
    let recovered = false;
    guest.onReconnect(() => {
      recovered = true;
      guest.send('ready');
    });
    void guest.leave(false);
    await until(() => a.frame.count === 1);
    await until(() => recovered && a.frame.count === 2 && b.frame.count === 2);
    assert.equal(b.frame.seat, 1);
    assert.equal(b.frame.match.session.state.fan.x, paused.session.state.fan.x);
    assert.deepEqual(a.frame.ready, [false, false]);
    host.send('lobby-ready', true);
    guest.send('lobby-ready', true);
    await until(() => a.frame.started && b.frame.started);
    // Ivo dashes straight toward the root planter. Both endpoints must see the same contact.
    const blockedAt = a.frame.match.session.state.seed.x;
    host.send('input', { ...neutral, x: 1, z: 0.18, dash: true });
    await until(() => a.frame.match.session.state.seed.x > blockedAt + 0.45);
    await wait(240);
    host.send('command', 'pause');
    await until(() => a.frame.paused && b.frame.paused);
    assert.deepEqual(a.frame.match.session.state, b.frame.match.session.state);
    assert.ok(a.frame.match.session.state.seed.x < -4.15);
    host.send('command', 'resume');
    await until(() => !a.frame.paused);
    await guest.leave();
    rooms.pop();
    await until(() => a.frame.count === 1);
    const waiting = structuredClone(a.frame.match);
    host.send('input', { ...neutral, x: -1, dash: false });
    await wait(120);
    assert.deepEqual(a.frame.match, waiting);
    const replacement = await new Client(url).joinById(host.roomId);
    rooms.push(replacement);
    const c = observe(replacement);
    await until(() => c.frame?.count === 2);
    assert.equal(c.frame.seat, 1);
    assert.equal(c.frame.match.session.state.fan.x, waiting.session.state.fan.x);
  } finally {
    await Promise.all(rooms.map((r) => r.leave()));
    await server.gracefullyShutdown(false);
    await rm(dir, { recursive: true });
  }
});

test('the shared director advances only after both halves of each chapter and plays the final scene', () => {
  const m = newMatch();
  for (const chapter of ['bridge', 'cart', 'shutter']) {
    assert.equal(m.reel, chapter);
    finishFilm(m);
    const s = m.session;
    chapterCommand(m, 'next');
    assert.equal(m.session, s);
    if (chapter === 'bridge') s.state.won = true;
    if (chapter === 'cart') s.cart.seedAboard = true;
    if (chapter === 'shutter') s.shutter.secured = true;
    tickMatch(m, neutral, neutral, 1 / 30);
    assert.equal(m.rideFilm, 'launch');
    assert.equal(s.travelling, true);
    finishFilm(m);
    s.passage.won = true;
    tickMatch(m, neutral, neutral, 1 / 30);
    assert.equal(m.rideFilm, 'arrival');
    finishFilm(m);
    assert.equal(s.travelling, false);
    if (chapter === 'cart') s.cart.won = true;
    if (chapter === 'shutter') {
      Object.assign(s.shutter.seed, { x: 5, z: -0.72 });
      Object.assign(s.shutter.fan, { x: 5, z: 0.75 });
      const tool = { ...neutral, action: true };
      for (let i = 0; i < 18; i++) tickMatch(m, tool, tool, 1 / 30);
      assert.equal(s.shutter.won, true);
      assert.equal(m.reel, null);
      assert.equal(s.delivery.phase, 'pickup');
      chapterCommand(m, 'next');
      assert.equal(m.session, s);
      Object.assign(s.delivery.seed, { x: -3.77, z: 0.32 });
      tickMatch(m, neutral, neutral, 1 / 30);
      tickMatch(m, tool, neutral, 1 / 30);
      assert.equal(s.delivery.phase, 'carry');
      Object.assign(s.delivery.seed, { x: 2.15, z: -0.8 });
      Object.assign(s.delivery.fan, { x: 3.96, z: -0.86 });
      for (let i = 0; i < 35; i++) tickMatch(m, neutral, tool, 1 / 30);
      tickMatch(m, tool, tool, 1 / 30);
      assert.equal(s.delivery.phase, 'label');
      Object.assign(s.delivery.fan, { x: 2.97, z: -0.75 });
      for (let i = 0; i < 31; i++) tickMatch(m, tool, { ...tool, x: 1 }, 1 / 30);
      assert.equal(m.reel, 'dawn');
      // The dawn film runs out into the closing film, which holds the replay until it ends.
      for (let i = 0; i < 60 * 30 && m.reel === 'dawn'; i++) tickMatch(m, neutral, neutral, 1 / 30);
      assert.equal(m.reel, 'closing');
      assert.equal(m.filmTime, 0);
      chapterCommand(m, 'next');
      assert.equal(m.session, s);
      assert.equal(m.reel, 'closing');
      finishFilm(m);
      assert.equal(m.reel, null);
      assert.equal(s.delivery.phase, 'received');
    }
    chapterCommand(m, 'next');
  }
  assert.deepEqual(m, newMatch());
});

test('render interpolation keeps authoritative physics intact and snaps on rescue', async () => {
  const { renderPoses } = await import('../src/online/interpolate.ts');
  const previous = newMatch().session,
    next = structuredClone(previous);
  next.state.fan.x += 0.6;
  const blend = renderPoses(previous, next, 0.5);
  assert.equal(blend.state.fan.x, previous.state.fan.x + 0.3);
  assert.equal(next.state.fan.x, previous.state.fan.x + 0.6);
  assert.deepEqual(blend.state.seed, previous.state.seed);
  next.state.fan.rescues++;
  assert.deepEqual(renderPoses(previous, next, 0.5).state.fan, next.state.fan);
});

test('a host can choose Nell and put her pane left for both clients', async () => {
  const server = createServer(fileURLToPath(new URL('../src/ui/index.html', import.meta.url)), ':memory:');
  await server.listen(0, '127.0.0.1');
  const url = 'http://127.0.0.1:' + server.transport.server.address().port;
  const rooms = [];
  try {
    const host = await new Client(url).create('greenhouse', { gardener: 1 });
    rooms.push(host);
    const a = observe(host);
    await until(() => a.frame?.count === 1);
    assert.deepEqual(a.frame, {
      match: newMatch(), run: { ms: 0, chapterMs: 0, chapters: {} }, seat: 1, leftGardener: 1, count: 1, ready: [false, false], started: false, paused: false, actions: [false, false],
    });
    const guest = await new Client(url).joinById(host.roomId, { gardener: 1 });
    rooms.push(guest);
    const b = observe(guest);
    await until(() => a.frame?.count === 2 && b.frame?.count === 2);
    assert.deepEqual([a.frame.seat, b.frame.seat], [1, 0]);
    assert.deepEqual([a.frame.leftGardener, b.frame.leftGardener], [1, 1]);
    host.send('lobby-ready', true);
    await until(() => a.frame.ready[a.frame.seat]);
    assert.equal(a.frame.started, false);
    host.send('command', 'skip');
    await wait(70);
    assert.deepEqual(a.frame.match, newMatch());
    guest.send('lobby-ready', true);
    await until(() => a.frame.started && b.frame.started);
    host.send('command', 'skip');
    await until(() => a.frame.match.reel === null);
    const before = a.frame.match.session.state;
    host.send('input', { ...neutral, x: 1, dash: false });
    await until(() => a.frame.match.session.state.fan.x > before.fan.x + 0.1);
    assert.deepEqual(a.frame.match.session.state.seed, before.seed);
  } finally {
    await Promise.allSettled(rooms.map((room) => room.leave()));
    await server.gracefullyShutdown(false);
  }
});

test('quick match pairs only searching teams and keeps a started game out of the queue', async () => {
  const server = createServer(fileURLToPath(new URL('../src/ui/index.html', import.meta.url)), ':memory:');
  await server.listen(0, '127.0.0.1');
  const url = 'http://127.0.0.1:' + server.transport.server.address().port;
  const rooms = new Set();
  async function search() {
    const room = await new Client(url).joinOrCreate('garden-quick');
    rooms.add(room);
    return { room, state: observe(room) };
  }
  try {
    const privateRoom = await new Client(url).create('greenhouse');
    rooms.add(privateRoom);
    const a = await search(), b = await search();
    assert.notEqual(privateRoom.roomId, a.room.roomId);
    assert.equal(a.room.roomId, b.room.roomId);
    await until(() => a.state.frame?.count === 2 && b.state.frame?.count === 2);
    a.room.send('lobby-ready', true);
    await until(() => b.state.frame.ready[0]);
    a.room.send('lobby-ready', false);
    await until(() => !b.state.frame.ready[0]);
    a.room.send('lobby-ready', true);
    b.room.send('lobby-ready', true);
    await until(() => a.state.frame.started);
    await b.room.leave();
    rooms.delete(b.room);
    await until(() => a.state.frame.count === 1);
    assert.deepEqual(a.state.frame.ready, [false, false]);
    const c = await search();
    assert.notEqual(c.room.roomId, a.room.roomId);
    await c.room.leave();
    rooms.delete(c.room);
    const d = await search();
    assert.notEqual(d.room.roomId, c.room.roomId);
  } finally {
    await Promise.allSettled([...rooms].map(room => room.leave()));
    await server.gracefullyShutdown(false);
  }
});

test('partner signals reach both players, identify the sender, and require an active pair', async () => {
  const server = createServer(fileURLToPath(new URL('../src/ui/index.html', import.meta.url)), ':memory:');
  await server.listen(0, '127.0.0.1');
  const url = 'http://127.0.0.1:' + server.transport.server.address().port;
  const rooms = [], heard = [[], []];
  try {
    const a = await new Client(url).create('greenhouse');
    rooms.push(a);
    const first = observe(a);
    const b = await new Client(url).joinById(a.roomId);
    rooms.push(b);
    observe(b);
    rooms.forEach((room, i) => room.onMessage('callout', msg => heard[i].push(msg)));
    await until(() => first.frame?.count === 2);
    a.send('callout', 'ready');
    rooms.forEach(room => room.send('lobby-ready', true));
    await until(() => first.frame.started);
    b.send('callout', 'other');
    b.send('callout', 'wait');
    b.send('callout', 'retry');
    a.send('callout', 'ready');
    await until(() => heard.every(messages => messages.length >= 2));
    for (const messages of heard) assert.deepEqual(messages.sort((a,b) => a.seat-b.seat), [
      { seat: 0, value: 'ready' }, { seat: 1, value: 'wait' },
    ]);
  } finally {
    await Promise.allSettled(rooms.map(room => room.leave()));
    await server.gracefullyShutdown(false);
  }
});

test('a player who drops mid-join frees the room instead of taking the server down', async () => {
  const server = createServer(fileURLToPath(new URL('../src/ui/index.html', import.meta.url)), ':memory:');
  await server.listen(0, '127.0.0.1');
  const port = server.transport.server.address().port;
  const unhandled = [];
  const record = (reason) => unhandled.push(reason);
  process.on('unhandledRejection', record);
  try {
    const seat = await fetch(`http://127.0.0.1:${port}/matchmake/create/greenhouse`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}',
    }).then((response) => response.json());
    const socket = new WebSocket(`ws://127.0.0.1:${port}/${seat.processId}/${seat.roomId}?sessionId=${seat.sessionId}`);
    await new Promise((resolve, reject) => {
      socket.onopen = () => socket.close();
      socket.onclose = resolve;
      socket.onerror = reject;
    });
    await wait(300);
    assert.deepEqual(unhandled, []);
    const host = await new Client(`ws://127.0.0.1:${port}`).create('greenhouse');
    const guest = await new Client(`ws://127.0.0.1:${port}`).joinById(host.roomId);
    assert.ok(host.sessionId && guest.sessionId);
    await Promise.all([host.leave(), guest.leave()]);
  } finally {
    process.off('unhandledRejection', record);
    await server.gracefullyShutdown(false);
  }
});
