import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@colyseus/sdk';
import { matchMaker } from '@colyseus/core';
import { openLeaderboard } from '../server/leaderboard.ts';
import { openDatabase } from '../server/database.ts';
import { createServer } from '../server/game.ts';
import { clockTime } from '../src/campaign/run-clock.ts';
import { landing } from '../src/campaign/shutter/delivery.ts';
import { restartChapter } from '../src/campaign/session.ts';
import { neutral } from '../src/core/player.ts';

const none = { overall: [], bridge: [], cart: [], shutter: [] };

test('finishes persist, tie across teams, and count each run just once', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'pane-board-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const db = join(dir, 'scores.sqlite');
  const database = openDatabase(db);
  const board = openLeaderboard(database);
  try {
    assert.deepEqual(board.boards(), { online: none, local: none });
    for (let i = 0; i < 13; i++) board.finish(String(i), 'Team ' + i, 10000 + i * 1000);
    const first = { team: 'Team 0', timeMs: 10000, place: 1 };
    assert.deepEqual(board.finish('0', 'Changed', 1), first);
    assert.deepEqual(board.finish('extra', 'Tied', 10000), { ...first, team: 'Tied' });
  } finally { database.close(); }
  const reopened = openDatabase(db);
  const restored = openLeaderboard(reopened);
  try {
    assert.deepEqual(restored.boards().online.overall, [
      { place: 1, team: 'Team 0', timeMs: 10000 }, { place: 1, team: 'Tied', timeMs: 10000 },
      ...Array.from({ length: 8 }, (_, i) => ({ place: i + 3, team: 'Team ' + (i + 1), timeMs: 11000 + i * 1000 })),
    ]);
    assert.equal(clockTime(3691521), '61:31.5');
  } finally { reopened.close(); }
});

test('local and online boards rank separately, overall and by chapter', () => {
  const database = openDatabase(':memory:');
  const board = openLeaderboard(database);
  try {
    assert.deepEqual(board.chapter('a', 'bridge', 'Online A', 60000), { place: 1, team: 'Online A', timeMs: 60000 });
    assert.deepEqual(board.chapter('b', 'bridge', 'Online B', 50000), { place: 1, team: 'Online B', timeMs: 50000 });
    assert.deepEqual(board.chapter('c', 'bridge', 'Local C', 70000, 'local'), { place: 1, team: 'Local C', timeMs: 70000 });
    assert.deepEqual(board.chapter('a', 'bridge', 'Renamed', 1000), { place: 2, team: 'Online A', timeMs: 60000 });
    board.chapter('a', 'cart', 'Online A', 80000);
    board.finish('c', 'Local C', 300000, 'local');
    assert.deepEqual(board.boards(), {
      online: {
        overall: [],
        bridge: [{ place: 1, team: 'Online B', timeMs: 50000 }, { place: 2, team: 'Online A', timeMs: 60000 }],
        cart: [{ place: 1, team: 'Online A', timeMs: 80000 }],
        shutter: [],
      },
      local: {
        overall: [{ place: 1, team: 'Local C', timeMs: 300000 }],
        bridge: [{ place: 1, team: 'Local C', timeMs: 70000 }],
        cart: [],
        shutter: [],
      },
    });
  } finally { database.close(); }
});

test('a board saved before local play keeps its finishes on the online board', () => {
  const database = openDatabase(':memory:');
  try {
    database.exec(`CREATE TABLE finishes (runId TEXT PRIMARY KEY, team TEXT NOT NULL, timeMs INTEGER NOT NULL CHECK (timeMs > 0));
      INSERT INTO finishes VALUES ('old', 'First Pair', 420000);`);
    const board = openLeaderboard(database);
    assert.deepEqual(board.boards().online.overall, [{ place: 1, team: 'First Pair', timeMs: 420000 }]);
    assert.deepEqual(board.boards().local.overall, []);
  } finally { database.close(); }
});

test('local times are checked, ranked on the local board and counted once per run and chapter', async () => {
  const server = createServer(fileURLToPath(new URL('../src/ui/index.html', import.meta.url)), ':memory:');
  await server.listen(0, '127.0.0.1');
  const url = 'http://127.0.0.1:' + server.transport.server.address().port;
  const post = (body) => fetch(url + '/api/local-times', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    .then(async (response) => [response.status, await response.json()]);
  const runId = '0c8f3b2a-1d4e-4f6a-9b7c-2e5d8a1f3c4b';
  try {
    assert.deepEqual(await post({ runId, team: ' Sill  Sprinters ', part: 'bridge', timeMs: 95000 }), [200, { place: 1, team: 'Sill Sprinters', timeMs: 95000 }]);
    assert.deepEqual(await post({ runId, team: 'Other', part: 'bridge', timeMs: 20000 }), [200, { place: 1, team: 'Sill Sprinters', timeMs: 95000 }]);
    assert.deepEqual(await post({ runId, part: 'campaign', timeMs: 600000 }), [200, { place: 1, team: 'Gardeners 0C8F3B', timeMs: 600000 }]);
    for (const [body, message] of [
      [{ runId: 'nope', part: 'bridge', timeMs: 95000 }, /Unknown run/],
      [{ runId, part: 'finale', timeMs: 95000 }, /Unknown chapter/],
      [{ runId, part: 'cart', timeMs: 9999 }, /outside the range/],
      [{ runId, part: 'cart', timeMs: 95000.5 }, /outside the range/],
      [{ runId, part: 'cart', timeMs: 86400001 }, /outside the range/],
      [{ runId, part: 'cart', timeMs: 95000, team: 'x'.repeat(25) }, /24 visible characters/],
      [{ runId, part: 'cart', timeMs: 95000, team: 'a\u200bb' }, /24 visible characters/],
    ]) {
      const [status, response] = await post(body);
      assert.equal(status, 400);
      assert.match(response.error, message);
    }
    const boards = await (await fetch(url + '/api/leaderboard')).json();
    assert.deepEqual(boards, {
      online: none,
      local: { ...none, overall: [{ place: 1, team: 'Gardeners 0C8F3B', timeMs: 600000 }], bridge: [{ place: 1, team: 'Sill Sprinters', timeMs: 95000 }] },
    });
  } finally {
    await server.gracefullyShutdown(false);
  }
});

test('the final shared action records one server-timed result for both clients and the public board', async () => {
  const server = createServer(fileURLToPath(new URL('../src/ui/index.html', import.meta.url)), ':memory:');
  await server.listen(0, '127.0.0.1');
  const url = 'http://127.0.0.1:' + server.transport.server.address().port;
  const rooms = [], frames = [];
  const until = async predicate => {
    const until = Date.now() + 4000;
    while (!predicate() && Date.now() < until) await new Promise(resolve => setTimeout(resolve, 15));
    assert.ok(predicate());
  };
  try {
    const read = async () => { const r = await fetch(url + '/api/leaderboard'); assert.equal(r.status, 200); return r.json(); };
    assert.deepEqual(await read(), { online: none, local: none });
    assert.equal((await fetch(url + '/api/leaderboard', { method: 'POST' })).status, 404);
    rooms.push(await new Client(url).create('greenhouse', { team: 'Slate Runners' }));
    rooms.push(await new Client(url).joinById(rooms[0].roomId));
    rooms.forEach((room, i) => { room.onMessage('frame', f => { frames[i] = f; }); room.send('ready'); });
    await until(() => frames[1]?.count === 2);
    rooms.forEach(room => room.send('lobby-ready', true));
    await until(() => frames.every(f => f.started));
    const authoritative = matchMaker.getLocalRoomById(rooms[0].roomId);
    assert.equal(authoritative.run.ms, 0, 'opening film is free');
    rooms[0].send('command', 'skip');
    await until(() => authoritative.run.ms > 60);
    rooms[0].send('command', 'pause');
    await until(() => frames[1].paused);
    const paused = authoritative.run.ms;
    await new Promise(resolve => setTimeout(resolve, 100));
    assert.equal(authoritative.run.ms, paused);
    // Advance the test fixture to the sill. The clients must still make the delivery through real inputs.
    const m = authoritative.match;
    m.session = restartChapter(m.session, 'shutter');
    m.session.shutter.won = m.session.passage.won = true;
    const d = m.session.delivery;
    Object.assign(d, { phase: 'label', turn: 0.99 });
    Object.assign(d.seed, landing.sill, { x: landing.sill.x - 0.32 });
    Object.assign(d.fan, landing.sill, { x: landing.sill.x + 0.32 });
    rooms[0].send('command', 'resume');
    await until(() => !frames[1].paused);
    rooms[0].send('input', { ...neutral, action: true, dash: false });
    rooms[1].send('input', { ...neutral, x: 1, action: true, dash: false });
    await until(() => frames[0]?.finish && frames[1]?.finish);
    const result = { place: 1, team: 'Slate Runners', timeMs: Math.round(authoritative.run.ms) };
    const split = { place: 1, team: 'Slate Runners', timeMs: authoritative.run.chapters.shutter };
    assert.equal(split.timeMs, Math.round(authoritative.run.ms - authoritative.run.chapterStart));
    assert.deepEqual(frames[0].run.chapters, { shutter: split.timeMs });
    assert.deepEqual(frames[0].finish, result);
    assert.deepEqual(frames[1].finish, result);
    assert.deepEqual(await read(), { online: { ...none, overall: [result], shutter: [split] }, local: none });
  } finally {
    await Promise.allSettled(rooms.map(room => room.leave()));
    await server.gracefullyShutdown(false);
  }
});
