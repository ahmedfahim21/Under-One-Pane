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
import { finishTime } from '../src/ui/standings.ts';
import { landing } from '../src/campaign/shutter/delivery.ts';
import { restartChapter } from '../src/campaign/session.ts';
import { neutral } from '../src/core/player.ts';

test('finishes persist, tie across teams, and count each run just once', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'pane-board-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const db = join(dir, 'scores.sqlite');
  const database = openDatabase(db);
  const board = openLeaderboard(database);
  try {
    assert.deepEqual(board.top(), []);
    for (let i = 0; i < 13; i++) board.finish(String(i), 'Team ' + i, 300 + i * 30);
    const first = { team: 'Team 0', timeMs: 10000, place: 1 };
    assert.deepEqual(board.finish('0', 'Changed', 1), first);
    assert.deepEqual(board.finish('extra', 'Tied', 300), { ...first, team: 'Tied' });
  } finally { database.close(); }
  const reopened = openDatabase(db);
  const restored = openLeaderboard(reopened);
  try {
    assert.deepEqual(restored.top(), [
      { place: 1, team: 'Team 0', timeMs: 10000 }, { place: 1, team: 'Tied', timeMs: 10000 },
      ...Array.from({ length: 8 }, (_, i) => ({ place: i + 3, team: 'Team ' + (i + 1), timeMs: 11000 + i * 1000 })),
    ]);
    assert.equal(finishTime(3691521), '61:31.5');
  } finally { reopened.close(); }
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
    assert.deepEqual(await read(), { standings: [] });
    assert.equal((await fetch(url + '/api/leaderboard', { method: 'POST' })).status, 404);
    rooms.push(await new Client(url).create('greenhouse', { team: 'Slate Runners' }));
    rooms.push(await new Client(url).joinById(rooms[0].roomId));
    rooms.forEach((room, i) => { room.onMessage('frame', f => { frames[i] = f; }); room.send('ready'); });
    await until(() => frames[1]?.count === 2);
    rooms.forEach(room => room.send('lobby-ready', true));
    await until(() => frames.every(f => f.started));
    const authoritative = matchMaker.getLocalRoomById(rooms[0].roomId);
    assert.equal(authoritative.runTicks, 0, 'opening film is free');
    rooms[0].send('command', 'skip');
    await until(() => authoritative.runTicks > 2);
    rooms[0].send('command', 'pause');
    await until(() => frames[1].paused);
    const paused = authoritative.runTicks;
    await new Promise(resolve => setTimeout(resolve, 100));
    assert.equal(authoritative.runTicks, paused);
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
    const result = { place: 1, team: 'Slate Runners', timeMs: Math.round(authoritative.runTicks * 1000 / 30) };
    assert.deepEqual(frames[0].finish, result);
    assert.deepEqual(frames[1].finish, result);
    assert.deepEqual(await read(), { standings: [result] });
  } finally {
    await Promise.allSettled(rooms.map(room => room.leave()));
    await server.gracefullyShutdown(false);
  }
});
