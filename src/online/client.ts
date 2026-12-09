import { Client, type Room } from '@colyseus/sdk';
import type { Frame, Intent, Seat } from './protocol.ts';
import { renderPoses } from './interpolate.ts';
import { voiceChat } from './voice.ts';
import { get } from '../ui/elements.ts';
export function onlineLobby(onFrame: (frame: Frame) => void, onExit: (reason: string) => void) {
  const voice = voiceChat();
  const lobby = get('online'),
    create = get<HTMLButtonElement>('create-room'),
    join = get<HTMLButtonElement>('join-room');
  const code = get<HTMLInputElement>('room-code'),
    status = get('room-status'),
    leave = get<HTMLButtonElement>('leave-room');
  const choices = [get<HTMLButtonElement>('room-ivo'), get<HTMLButtonElement>('room-nell')];
  const rolePicker = get('room-role');
  let preferredGardener: Seat = 0;
  const invite = new URL(location.href).searchParams.get('room');
  if (invite) code.value = invite;
  let room: Room | undefined;
  let latest: Frame | undefined;
  let priorFrame: Frame | undefined;
  let arrival = 0;
  let busy = false,
    previous = '',
    sent = 0;
  const sync = () => {
    rolePicker.hidden = !!room;
    choices.forEach((choice, i) => {
      choice.disabled = busy;
      choice.setAttribute('aria-pressed', String(i === preferredGardener));
    });
    create.disabled = busy || !!room;
    join.disabled = busy || !!room || !code.value.trim();
    code.disabled = busy || !!room;
    leave.hidden = !room;
    get<HTMLButtonElement>('menu-play').disabled = busy || (!!room && latest?.count !== 2);
  };
  const clear = (reason: string) => {
    voice.detach();
    room = undefined;
    latest = priorFrame = undefined;
    previous = '';
    sent = 0;
    status.textContent = reason;
    sync();
    onExit(reason);
  };
  async function connect(host: boolean) {
    if (busy || room) return;
    busy = true;
    sync();
    status.textContent = host ? 'Opening a greenhouse…' : 'Finding the greenhouse…';
    try {
      const client = new Client(location.origin);
      const current = host ? await client.create('greenhouse', { gardener: preferredGardener, team: get<HTMLInputElement>('team-name').value.trim() }) : await client.joinById(code.value.trim());
      room = current;
      voice.attach(current);
      current.reconnection.minUptime = 0;
      code.value = current.roomId;
      current.onLeave(() => {
        if (room === current) clear('You left the room.');
      });
      current.onDrop(() => {
        if (room !== current) return;
        if (latest) {
          latest = { ...latest, count: 0 };
          onFrame(latest);
          sync();
        }
        status.textContent = 'Connection interrupted. Reconnecting…';
      });
      current.onReconnect(() => current.send('ready'));
      current.onError((_code, message) => {
        status.textContent = message || 'The room connection failed.';
      });
      current.onMessage('frame', (frame: Frame) => {
        const prior = latest;
        priorFrame = prior;
        arrival = performance.now();
        latest = frame;
        const role = frame.seat === 0 ? 'Ivo' : 'Nell';
        const line =
          'Room ' +
          current.roomId +
          ' · You are ' +
          role +
          (frame.count < 2 ? ' · Waiting for your partner' : '');
        if (status.textContent !== line) status.textContent = line;
        const lobbyChanged = !prior || prior.count !== frame.count || prior.paused !== frame.paused;
        onFrame(frame);
        if (lobbyChanged) sync();
      });
      current.send('ready');
    } catch (err) {
      status.textContent = 'Could not open the room. ' + (err instanceof Error ? err.message : String(err));
    } finally {
      busy = false;
      sync();
    }
  }
  choices.forEach((choice, i) => {
    choice.onclick = () => {
      preferredGardener = i === 1 ? 1 : 0;
      sync();
    };
  });
  create.onclick = () => void connect(true);
  join.onclick = () => void connect(false);
  code.oninput = sync;
  code.onkeydown = (e) => {
    if (e.key === 'Enter' && !join.disabled) void connect(false);
  };
  leave.onclick = () => {
    if (!room) return;
    voice.detach();
    void room.leave();
  };
  lobby.hidden = !['http:', 'https:'].includes(location.protocol);
  sync();
  return {
    get preferredGardener() {
      return preferredGardener;
    },
    get room() {
      return room;
    },
    get frame() {
      return latest;
    },
    displayedSession() {
      if (!latest) return undefined;
      return renderPoses(
        priorFrame?.match.session,
        latest.match.session,
        (performance.now() - arrival) / (1000 / 15),
      );
    },
    get busy() {
      return busy;
    },
    command(value: 'pause' | 'resume' | 'next' | 'restart' | 'skip') {
      room?.send('command', value);
    },
    input(i: Intent) {
      const now = performance.now(),
        key = JSON.stringify(i);
      if (room && latest?.count === 2 && (key !== previous || now - sent >= 170)) {
        room.send('input', i);
        previous = key;
        sent = now;
      }
    },
  };
}
