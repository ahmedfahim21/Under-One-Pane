import { dirname, join } from 'node:path';
import { isPhone } from '../src/ui/phone.ts';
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
      const themeFiles = ['theme.css', 'old-standard.ttf', 'old-standard-italic.ttf', 'archivo-narrow.ttf'];
      app.get(themeFiles.map(name => '/ui/' + name), (req, res) =>
        res.sendFile(join(dirname(game), req.path), { maxAge: '1h' }));
      for (const page of ['privacy', 'consent']) {
        app.get('/' + page, (_req, res) => res.sendFile(join(dirname(game), page + '.html')));
      }
      app.get('/', (req, res) => {
        res.vary('User-Agent').vary('Sec-CH-UA-Mobile');
        const phone = isPhone(req.get('User-Agent') || '', req.get('Sec-CH-UA-Mobile') === '?1');
        res.sendFile(phone ? join(dirname(game), 'handoff.html') : game);
      });
      app.get('/api/leaderboard', (_req, res) => res.set('Cache-Control', 'no-store').json({ standings: board.top() }));
      app.get('/health', (_req, res) => res.json({ status: 'ok' }));
    },
  });
  class HostedGreenhouse extends Greenhouse {
    protected leaderboard = board;
  }
  server.define('greenhouse', HostedGreenhouse);
  server.define('garden-quick', HostedGreenhouse);
  server.onShutdown(() => board.close());
  return server;
}
