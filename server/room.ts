import { roomVoice } from './voice.ts';
import { Room, type Client } from '@colyseus/core';
import { neutral } from '../src/core/player.ts';
import { applyDash, newDash } from '../src/core/dash.ts';
import { controlMode } from '../src/campaign/session.ts';
import { newMatch, tickMatch, chapterCommand, finishFilm } from '../src/campaign/match.ts';
import { validIntent, type Intent, type Seat } from '../src/online/protocol.ts';

const idle = () => ({ ...neutral, dash: false });
const makeSeat = () => ({
  id: '',
  input: idle() as Intent,
  dash: newDash(),
  lastInput: 0,
  pressed: { jump: false, action: false, dash: false },
});
export class Greenhouse extends Room {
  maxClients = 2;
  private seats = [makeSeat(), makeSeat()];
  private match = newMatch();
  private leftGardener: Seat = 0;
  private paused = false;
  private readyToPlay = new Set<string>();
  private tick = 0;
  private voice = roomVoice();
  onCreate(options?: { gardener?: unknown }) {
    this.leftGardener = options?.gardener === 1 ? 1 : 0;
    this.setPrivate(true);
    this.onMessage('ready', (client) => {
      this.readyToPlay.add(client.sessionId);
      this.publish();
    });
    this.onMessage('voice-join', client => {
      if (this.readyToPlay.has(client.sessionId)) void this.voice.join(client);
    });
    this.onMessage('voice-leave', client => this.voice.leave(client));
    this.onMessage('voice-signal', (client, raw: unknown) => this.voice.signal(client, raw));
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
      if (this.readyToPlay.size !== 2) return;
      if (command === 'pause' || command === 'resume') this.paused = command === 'pause';
      else if (command === 'skip' && !this.paused) finishFilm(this.match);
      else if (command === 'next' || command === 'restart') {
        chapterCommand(this.match, command);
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
        tickMatch(this.match, inputs[0], inputs[1], dt);
        if (++this.tick % 2 === 0) this.publish();
      }
    }, 1000 / 30);
  }
  private get playing() {
    return this.readyToPlay.size === 2 && !this.paused;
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
        seat: this.seats.findIndex((s) => s.id === client.sessionId) as Seat,
        count,
        leftGardener: this.leftGardener,
        paused: this.paused,
        actions: this.seats.map((s) => s.input.action),
      });
    }
  }
  onJoin(client: Client) {
    const first = this.seats[this.leftGardener];
    const seat = first.id ? this.seats[1 - this.leftGardener] : first;
    if (seat.id) throw new Error('Both gardeners are here.');
    seat.id = client.sessionId;
  }
  onDrop(client: Client) {
    this.voice.leave(client);
    this.readyToPlay.delete(client.sessionId);
    this.clearInputs();
    this.publish();
    this.allowReconnection(client, 20);
  }
  onLeave(client: Client) {
    this.voice.leave(client);
    const seat = this.seats.find((s) => s.id === client.sessionId);
    if (seat) seat.id = '';
    this.readyToPlay.delete(client.sessionId);
    this.clearInputs();
    this.paused = false;
    this.publish();
  }
}
