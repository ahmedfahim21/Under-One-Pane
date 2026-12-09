import { randomUUID } from 'node:crypto';
import type { Leaderboard } from './leaderboard.ts';
import { advanceRun, clockRunning, newRunClock } from '../src/campaign/run-clock.ts';
import type { Analytics } from './analytics.ts';
import { teamName } from './team.ts';
import type { Standing } from '../src/online/protocol.ts';
import { roomVoice } from './voice.ts';
import { Room, ServerError, matchMaker, type Client } from '@colyseus/core';
import { newRoomCode } from '../src/online/room-code.ts';
import { neutral } from '../src/core/player.ts';
import { applyDash, newDash } from '../src/core/dash.ts';
import { controlMode } from '../src/campaign/session.ts';
import { newMatch, tickMatch, chapterCommand, finishFilm } from '../src/campaign/match.ts';
import { callouts, validIntent, type Intent, type Invitation, type Seat } from '../src/online/protocol.ts';

const idle = () => ({ ...neutral, dash: false });
const makeSeat = () => ({
  id: '',
  input: idle() as Intent,
  dash: newDash(),
  lastInput: 0,
  lastCallout: -Infinity,
  pressed: { jump: false, action: false, dash: false },
});
export abstract class Greenhouse extends Room {
  protected abstract leaderboard: Leaderboard;
  protected abstract analytics: Analytics;
  private run = newRunClock(randomUUID());
  private team = '';
  private named = false;
  private finish?: Standing;
  maxClients = 2;
  private seats = [makeSeat(), makeSeat()];
  private match = newMatch();
  private leftGardener: Seat = 0;
  private paused = false;
  private confirmed = new Set<string>();
  private readyToPlay = new Set<string>();
  private tick = 0;
  private voice = roomVoice();
  private counted = false;
  onCreate(options?: { gardener?: unknown; team?: unknown }) {
    const team = teamName(options?.team, this.run.runId);
    if (team === null) throw new ServerError(400, 'Choose a team name of up to 24 visible characters.');
    this.team = team;
    this.named = typeof options?.team === 'string' && options.team.trim() !== '';
    this.leftGardener = options?.gardener === 1 ? 1 : 0;
    this.roomId = newRoomCode((code) => !!matchMaker.getLocalRoomById(code));
    this.setPrivate(this.roomName !== 'garden-quick');
    this.analytics.event(this.roomName === 'garden-quick' ? 'room-quick' : 'room-private');
    this.onMessage('ready', (client) => {
      this.readyToPlay.add(client.sessionId);
      this.publish();
    });
    this.onMessage('lobby-ready', (client, choice: unknown) => {
      if (typeof choice !== 'boolean' || this.confirmed.size === 2 ||
          this.readyToPlay.size !== 2 || !this.readyToPlay.has(client.sessionId)) return;
      if (choice) this.confirmed.add(client.sessionId);
      else this.confirmed.delete(client.sessionId);
      if (this.confirmed.size === 2 && !this.counted) {
        this.counted = true;
        this.analytics.event('online-start');
      }
      if (this.confirmed.size === 2 && this.roomName === 'garden-quick') this.setPrivate(true);
      this.publish();
    });
    this.onMessage('voice-join', client => {
      if (this.readyToPlay.size !== 2 || !this.readyToPlay.has(client.sessionId)) return;
      this.analytics.event('voice-join');
      void this.voice.join(client);
    });
    this.onMessage('voice-leave', client => this.voice.leave(client));
    this.onMessage('voice-signal', (client, raw: unknown) => this.voice.signal(client, raw));
    this.onMessage('callout', (client, value: unknown) => {
      if (this.confirmed.size !== 2 || typeof value !== 'string' || !Object.hasOwn(callouts, value)) return;
      const seat = this.seats.findIndex(s => s.id === client.sessionId);
      if (seat < 0) return;
      const now = performance.now();
      if (now - this.seats[seat].lastCallout < 1200) return;
      this.seats[seat].lastCallout = now;
      this.broadcast('callout', { seat, value });
    });
    this.onMessage('input', (client, raw: unknown) => {
      const s = this.seats.find((s) => s.id === client.sessionId);
      if (!s || !validIntent(raw) || !this.playing) return;
      for (const button of ['jump', 'action', 'dash'] as const) {
        if (raw[button] && !s.input[button]) s.pressed[button] = true;
      }
      s.input = { x: raw.x, z: raw.z, jump: raw.jump, action: raw.action, dash: raw.dash, toolZ: raw.toolZ };
      s.lastInput = performance.now();
    });
    this.onMessage('command', (_client, command: unknown) => {
      if (this.confirmed.size !== 2) return;
      if (command === 'pause' || command === 'resume') this.paused = command === 'pause';
      else if (command === 'skip' && !this.paused) finishFilm(this.match);
      else if (command === 'next' || command === 'restart') {
        const previous = this.match.session.chapter;
        chapterCommand(this.match, command);
        if (previous === 'shutter' && this.match.session.chapter === 'bridge') {
          this.run = newRunClock(randomUUID());
          this.finish = undefined;
        }
        this.paused = false;
      } else return;
      this.clearInputs();
      this.publish();
    });
    let accumulated = 0;
    const dt = 1 / 30;
    this.setSimulationInterval((ms) => {
      if (!this.playing) {
        accumulated = 0;
        return;
      }
      accumulated += Math.min(ms / 1000, 0.2);
      while (accumulated >= dt) {
        accumulated -= dt;
        const s = this.match.session;
        const inputs = this.seats.map((seat, index) => {
          const mode = controlMode(s, index);
          const enabled = !this.match.reel && !this.match.rideFilm && (mode === 'walk' || mode === 'roof');
          if (performance.now() - seat.lastInput > 550) seat.input = idle();
          const input = { ...seat.input };
          for (const button of ['jump', 'action', 'dash'] as const) {
            input[button] ||= seat.pressed[button];
            seat.pressed[button] = false;
          }
          return applyDash(seat.dash, input, input.dash, enabled, dt);
        });
        const counted = clockRunning(this.run, this.match);
        tickMatch(this.match, inputs[0], inputs[1], dt);
        const mark = advanceRun(this.run, this.match, counted, dt * 1000);
        if (mark) {
          this.leaderboard.chapter(this.run.runId, mark.chapter, this.team, mark.ms);
          this.analytics.event('online-chapter');
        }
        if (mark?.campaign !== undefined) {
          this.finish = this.leaderboard.finish(this.run.runId, this.team, mark.campaign);
          this.analytics.event('online-finish');
        }
        if (++this.tick % 2 === 0) this.publish();
      }
    }, 1000 / 30);
  }
  private get playing() {
    return this.confirmed.size === 2 && !this.paused;
  }
  private clearInputs() {
    this.seats.forEach((s) => {
      s.input = idle();
      s.dash = newDash();
      s.pressed = { jump: false, action: false, dash: false };
    });
  }
  private publish() {
    const count = this.readyToPlay.size;
    for (const client of this.clients) {
      if (!this.readyToPlay.has(client.sessionId)) continue;
      client.send('frame', {
        match: this.match,
        ...(this.finish && { finish: this.finish }),
        run: { ms: Math.round(this.run.ms), chapterMs: Math.round(this.run.ms - this.run.chapterStart), chapters: this.run.chapters },
        seat: this.seats.findIndex((s) => s.id === client.sessionId) as Seat,
        count,
        ready: this.seats.map(seat => this.confirmed.has(seat.id)),
        started: this.confirmed.size === 2,
        leftGardener: this.leftGardener,
        paused: this.paused,
        actions: this.seats.map((s) => s.input.action),
      });
    }
  }
  // The seat an invitation offers, or none once both gardeners are in or play has begun.
  invitation(): Invitation {
    const open = this.confirmed.size === 2 ? -1 : this.seats.findIndex((seat) => !seat.id);
    return { team: this.named ? this.team : null, open: open < 0 ? null : (open as Seat) };
  }
  onJoin(client: Client) {
    const first = this.seats[this.leftGardener];
    const seat = first.id ? this.seats[1 - this.leftGardener] : first;
    if (seat.id) throw new Error('Both gardeners are here.');
    seat.id = client.sessionId;
    seat.lastCallout = -Infinity;
    this.analytics.event('room-join');
  }
  onDrop(client: Client) {
    for (const peer of this.clients) this.voice.leave(peer);
    this.voice.leave(client);
    this.confirmed.clear();
    this.readyToPlay.delete(client.sessionId);
    this.clearInputs();
    this.publish();
    this.allowReconnection(client, 20).catch((reason: unknown) => {
      // A timed-out window rejects with false; Colyseus then removes the client itself.
      if (reason === false) return;
      // A client that drops before its join completes cannot reconnect. Free its seat here:
      // left unhandled, this rejection ends the whole server process.
      if (reason instanceof Error && reason.message === 'not joined') {
        this.onLeave(client);
        return;
      }
      console.error('Unexpected failure holding a seat for reconnection', reason);
    });
  }
  onLeave(client: Client) {
    for (const peer of this.clients) this.voice.leave(peer);
    this.voice.leave(client);
    this.confirmed.clear();
    const seat = this.seats.find((s) => s.id === client.sessionId);
    if (seat) seat.id = '';
    this.readyToPlay.delete(client.sessionId);
    this.clearInputs();
    this.paused = false;
    this.publish();
  }
}
