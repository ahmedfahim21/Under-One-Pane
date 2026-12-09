import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { Greenhouse } from './room.ts';
import { openLeaderboard } from './leaderboard.ts';

export function createServer(game: string, database: string) {
  const board = openLeaderboard(database);
  const server = new Server({
    transport: new WebSocketTransport({ maxPayload: 8192 }),
    greet: false,
    express: (app) => {
      app.get('/', (_req, res) => res.sendFile(game));
      app.get('/api/leaderboard', (_req, res) => res.set('Cache-Control', 'no-store').json({ standings: board.top() }));
      app.get('/health', (_req, res) => res.json({ status: 'ok' }));
    },
  });
  server.define('greenhouse', class extends Greenhouse {
    protected leaderboard = board;
  });
  server.onShutdown(() => board.close());
  return server;
}
