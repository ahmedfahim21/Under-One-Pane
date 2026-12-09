import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { Greenhouse } from './room.ts';
export function createServer(game: string) {
  const server = new Server({
    transport: new WebSocketTransport({ maxPayload: 8192 }),
    greet: false,
    express: (app) => {
      app.get('/', (_req, res) => res.sendFile(game));
      app.get('/health', (_req, res) => res.json({ status: 'ok' }));
    },
  });
  server.define('greenhouse', Greenhouse);
  return server;
}
