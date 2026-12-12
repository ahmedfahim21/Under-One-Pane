import { dirname, join } from 'node:path';
import { isPhone } from '../src/ui/phone.ts';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { Server, matchMaker } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { Greenhouse } from './room.ts';
import { openLeaderboard } from './leaderboard.ts';
import { openDatabase } from './database.ts';
import { browserEvents, openAnalytics, type GameEvent } from './analytics.ts';
import { RequestError, clientAddress, rateLimit, readJson } from './http.ts';
import { statsAuthorized, statsPage } from './stats-page.ts';
import { teamName } from './team.ts';
import { shareTags, socialPreview } from './share-tags.ts';
import type { Invitation } from '../src/online/protocol.ts';

export function createServer(game: string, database: string, statsPassword = process.env.STATS_PASSWORD || '') {
  const db = openDatabase(database);
  const board = openLeaderboard(db);
  const analytics = openAnalytics(db);
  const beaconLimit = rateLimit(60, 60_000);
  const statsAttempts = rateLimit(10, 15 * 60_000);
  const localLimit = rateLimit(30, 60 * 60_000);
  // Entry pages are read once and split at their share slot. A page without the slot is served whole.
  const pages = new Map<string, Promise<[string, string?]>>();
  const page = (path: string) => {
    let found = pages.get(path);
    if (!found) {
      found = readFile(path, 'utf8').then((html): [string, string?] => {
        const slot = html.indexOf('<!-- SHARE -->');
        return slot < 0 ? [html] : [html.slice(0, slot), html.slice(slot + '<!-- SHARE -->'.length)];
      });
      found.catch(() => pages.delete(path));
      pages.set(path, found);
    }
    return found;
  };
  // The card's content hash versions its URL. A build without the card fails the page loudly.
  let card: Promise<string> | undefined;
  const cardVersion = () => {
    card ??= readFile(join(dirname(game), 'share-card.jpg')).then((bytes) => createHash('sha256').update(bytes).digest('hex').slice(0, 10));
    card.catch(() => (card = undefined));
    return card;
  };
  const invitation = (roomId: string): Invitation | null => {
    if (!/^[\w-]{1,40}$/.test(roomId)) return null;
    const room = matchMaker.getLocalRoomById(roomId);
    return room instanceof Greenhouse ? room.invitation() : null;
  };
  const server = new Server({
    transport: new WebSocketTransport({ maxPayload: 8192 }),
    greet: false,
    express: (app) => {
      const themeFiles = ['theme.css', 'old-standard.ttf', 'old-standard-italic.ttf', 'archivo-narrow.ttf'];
      app.get(themeFiles.map(name => '/ui/' + name), (req, res) =>
        res.sendFile(join(dirname(game), req.path), { maxAge: '1h' }));
      // Pack names are content hashes, so a browser can keep each one for good.
      app.get('/assets/:file', (req, res, next) => {
        if (!/^[0-9a-f]{16}\.pack$/.test(req.params.file)) return next();
        res.sendFile(join(dirname(game), 'assets', req.params.file), { maxAge: '365d', immutable: true }, (error) => {
          if (error && !res.headersSent) next();
        });
      });
      for (const page of ['privacy', 'consent']) {
        app.get(['/' + page, '/' + page + '.html'], (_req, res) => res.sendFile(join(dirname(game), page + '.html')));
      }
      app.get('/share-card.jpg', (_req, res) => res.sendFile('share-card.jpg', { root: dirname(game), maxAge: '1d' }));
      app.get('/apple-touch-icon.png', (_req, res) => res.sendFile(join(dirname(game), 'apple-touch-icon.png'), { maxAge: '7d' }));
      // Fill the same share slot per request so a pasted invitation names its open seat.
      app.get('/', async (req, res) => {
        res.vary('User-Agent').vary('Sec-CH-UA-Mobile');
        const agent = req.get('User-Agent') || '';
        const phone = isPhone(agent, req.get('Sec-CH-UA-Mobile') === '?1');
        const [before, after] = socialPreview(agent) ?? await page(phone ? join(dirname(game), 'handoff.html') : game);
        const room = typeof req.query.room === 'string' ? req.query.room : null;
        const origin = (req.get('X-Forwarded-Proto') ?? req.protocol) + '://' + req.get('Host');
        const tags = after === undefined ? '' : shareTags(origin, room, room ? invitation(room) : null, await cardVersion());
        res.type('html').set('Cache-Control', 'no-cache').send(before + tags + (after ?? ''));
      });
      app.get('/api/rooms/:id', (req, res) => {
        const found = invitation(req.params.id);
        if (!found) return res.status(404).json({ error: 'That room has closed.' });
        res.set('Cache-Control', 'no-store').json(found);
      });
      app.post('/api/visit', async (req, res) => {
        try {
          if (!beaconLimit(clientAddress(req))) throw new RequestError(429, 'Too many requests.');
          const body = (await readJson(req)) as Record<string, unknown> | null;
          const text = (value: unknown) => (typeof value === 'string' ? value.slice(0, 300) : undefined);
          if (body?.page !== 'game' && body?.page !== 'phone') throw new RequestError(400, 'Unknown page.');
          analytics.visit(body.page, clientAddress(req), req.get('User-Agent') || '', {
            referrer: text(body.referrer), campaign: text(body.campaign), timeZone: text(body.timeZone), host: req.get('Host'),
          });
          res.status(204).end();
        } catch (error) {
          if (!(error instanceof RequestError)) throw error;
          res.status(error.status).json({ error: error.message });
        }
      });
      app.post('/api/events/:name', (req, res) => {
        if (!browserEvents.has(req.params.name)) return res.status(404).json({ error: 'Unknown event.' });
        if (!beaconLimit(clientAddress(req))) return res.status(429).json({ error: 'Too many requests.' });
        analytics.event(req.params.name as GameEvent);
        res.status(204).end();
      });
      app.get('/stats', (req, res) => {
        if (!statsPassword) return res.status(404).send('Not found');
        res.set('Cache-Control', 'no-store');
        if (!statsAuthorized(req.get('Authorization'), statsPassword)) {
          // Each unauthorized request counts, so guessing is limited to ten tries per quarter hour.
          if (!statsAttempts(clientAddress(req))) return res.status(429).send('Too many attempts. Try again later.');
          return res.status(401).set('WWW-Authenticate', 'Basic realm="Under One Pane stats", charset="UTF-8"').send('Sign in to see stats.');
        }
        const span = Math.min(Math.max(Number(req.query.days) || 30, 1), 365);
        res.type('html').send(statsPage(analytics.report(span), span));
      });
      app.get('/api/leaderboard', (_req, res) => res.set('Cache-Control', 'no-store').json(board.boards()));
      // Local play is timed in the browser, so these times go to the separate local board.
      app.post('/api/local-times', async (req, res) => {
        try {
          if (!localLimit(clientAddress(req))) throw new RequestError(429, 'Too many times sent. Try again later.');
          const body = (await readJson(req)) as Record<string, unknown> | null;
          const runId = typeof body?.runId === 'string' && /^[0-9a-f-]{36}$/.test(body.runId) ? body.runId : null;
          const part = body?.part;
          const timeMs = body?.timeMs;
          if (!runId) throw new RequestError(400, 'Unknown run.');
          if (part !== 'campaign' && part !== 'bridge' && part !== 'cart' && part !== 'shutter') throw new RequestError(400, 'Unknown chapter.');
          if (typeof timeMs !== 'number' || !Number.isInteger(timeMs) || timeMs < 10_000 || timeMs > 86_400_000) {
            throw new RequestError(400, 'That time is outside the range the board accepts.');
          }
          const team = teamName(body?.team, runId);
          if (team === null) throw new RequestError(400, 'Choose a team name of up to 24 visible characters.');
          const standing = part === 'campaign' ? board.finish(runId, team, timeMs, 'local') : board.chapter(runId, part, team, timeMs, 'local');
          analytics.event(part === 'campaign' ? 'local-finish' : 'local-chapter');
          res.json(standing);
        } catch (error) {
          if (!(error instanceof RequestError)) throw error;
          res.status(error.status).json({ error: error.message });
        }
      });
      app.get('/health', (_req, res) => res.json({ status: 'ok' }));
    },
  });
  class HostedGreenhouse extends Greenhouse {
    protected leaderboard = board;
    protected analytics = analytics;
  }
  server.define('greenhouse', HostedGreenhouse);
  server.define('garden-quick', HostedGreenhouse);
  server.onShutdown(() => db.close());
  return server;
}
