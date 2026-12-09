import { Client, type Room } from '@colyseus/sdk';
import { callouts, type Callout, type Frame, type Intent, type Seat } from './protocol.ts';
import { renderPoses } from './interpolate.ts';
import { invitationLink, shareControls } from '../ui/share-link.ts';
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
  let creating = false, quick = false, connected = false, attempt = 0;
  let leaving = false, inputAvailable = true;
  let hadPartner = false, usingInvite = !!invite;
  let calloutTimer: number | undefined;
  const signalMenu = get<HTMLDetailsElement>('room-signals');
  const notice = get('partner-callout');
  const voicePanel = get('voice-controls');
  for (const button of signalMenu.querySelectorAll<HTMLButtonElement>('button')) {
    button.onclick = () => {
      if (!latest?.started) return;
      room?.send('callout', button.dataset.callout);
      signalMenu.open = false;
      signalMenu.querySelector('summary')?.focus();
    };
  }
  function placeCommunication() {
    const inSetup = !get('page-network').hidden && !get('front-menu').hidden;
    const parent = inSetup ? get('lobby-voice') : get('stage');
    if (voicePanel.parentElement !== parent) parent.append(voicePanel);
  }
  new MutationObserver(placeCommunication).observe(get('page-network'), { attributes: true, attributeFilter: ['hidden'] });
  const address = get<HTMLInputElement>('invite-address');
  const confirm = get<HTMLButtonElement>('confirm-ready');
  shareControls(get('share-room'), get('copy-room'), address, get('share-status'));
  const names = ['Ivo · Seed', 'Nell · Fan'];
  // Readiness waits until this player's game files are downloaded and the world is built.
  let worldStatus: string | null = 'Preparing the greenhouse…';
  function sync() {
    const waiting = !!room && !latest?.started;
    get('room-entry').hidden = usingInvite || creating || !!room || busy;
    get('room-code-entry').hidden = creating || !!room || busy;
    get('different-room').hidden = !usingInvite || !!room || busy;
    rolePicker.hidden = !creating || !!room || busy;
    choices.forEach((choice, i) => choice.setAttribute('aria-pressed', String(i === preferredGardener)));
    join.disabled = !code.value.trim() || busy;
    leave.hidden = !room && !busy && !creating;
    leave.textContent = busy || creating && !room || quick && waiting && !hadPartner ? 'Cancel' : 'Leave room';
    get('room-setup').hidden = !room;
    get('room-seats').hidden = !room || !latest;
    get('room-share').hidden = !room || quick || !waiting || latest?.count === 2;
    signalMenu.hidden = !latest?.started;
    if (signalMenu.hidden) signalMenu.open = false;
    confirm.hidden = !waiting;
    confirm.disabled = !connected || !inputAvailable || latest?.count !== 2 || worldStatus !== null;
    const ownReady = latest && latest.ready[latest.seat];
    confirm.textContent = worldStatus ?? (!inputAvailable ? 'Choose an input to play' : ownReady ? 'Cancel ready' : 'Ready to play');
    get<HTMLButtonElement>('menu-play').disabled = busy || waiting;
    if (latest) {
      const peer = 1 - latest.seat;
      get('own-role').className = latest.seat === 0 ? 'gardener seed' : 'gardener fan';
      get('peer-role').className = peer === 0 ? 'gardener seed' : 'gardener fan';
      get('own-ready').dataset.ready = String(ownReady);
      get('peer-ready').dataset.ready = String(latest.ready[peer]);
      get('own-role').textContent = names[latest.seat] + ' · You';
      get('peer-role').textContent = names[peer] + ' · Partner';
      get('own-ready').textContent = !connected ? 'Reconnecting' : ownReady ? 'Ready' : 'Setting up';
      get('peer-ready').textContent = latest.count < 2 ? 'Away' : latest.ready[peer] ? 'Ready' : 'Setting up';
      voice.partner(connected && latest.count === 2);
      placeCommunication();
    }
  }
  function forgetInvite() {
    usingInvite = false;
    code.value = '';
    const url = new URL(location.href);
    if (url.searchParams.has('room')) {
      url.searchParams.delete('room');
      history.replaceState(history.state, '', url);
    }
  }
  function clear(reason: string) {
    forgetInvite();
    voice.detach();
    room = undefined;
    latest = priorFrame = undefined;
    previous = '';
    window.clearTimeout(calloutTimer);
    notice.hidden = true;
    sent = 0;
    creating = quick = connected = hadPartner = false;
    address.value = '';
    get('share-status').textContent = '';
    status.textContent = reason;
    sync();
    onExit(leaving ? '' : reason);
    leaving = false;
  }
  async function connect(mode: 'invite' | 'code' | 'quick') {
    if (busy || room) return;
    const ticket = ++attempt;
    busy = true;
    quick = mode === 'quick';
    sync();
    status.textContent = quick ? 'Looking for a partner…' : mode === 'invite' ? 'Opening your room…' : 'Joining your friend…';
    try {
      const client = new Client(location.origin);
      const current = mode === 'invite' ? await client.create('greenhouse', { gardener: preferredGardener, team: get<HTMLInputElement>('team-name').value.trim() })
        : quick ? await client.joinOrCreate('garden-quick') : await client.joinById(code.value.trim());
      if (ticket !== attempt) { await current.leave(); return; }
      room = current;
      connected = true;
      voice.attach(current);
      current.reconnection.minUptime = 0;
      address.value = invitationLink(location.href, current.roomId);
      get('invite-code').textContent = current.roomId;
      get('local-invite-note').hidden = !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
      current.onLeave(() => {
        if (room === current) clear(leaving ? '' : 'Room closed. You can invite a friend or find another partner.');
      });
      current.onDrop(() => {
        if (room !== current) return;
        connected = false;
        if (latest) {
          latest = { ...latest, count: 0, ready: [false, false], started: false };
          onFrame(latest);
        }
        sync();
        status.textContent = 'Connection lost. Holding your seat while we reconnect…';
      });
      current.onReconnect(() => { if (room === current) { connected = true; current.send('ready'); } });
      current.onError((_code, message) => {
        if (room === current) status.textContent = message || 'The room connection failed.';
      });
      current.onMessage('callout', ({ seat, value }: { seat: Seat; value: Callout }) => {
        if (room !== current || !latest?.started) return;
        notice.textContent = (seat === 0 ? 'Ivo' : 'Nell') + ' · ' + callouts[value];
        notice.hidden = false;
        window.clearTimeout(calloutTimer);
        calloutTimer = window.setTimeout(() => { notice.hidden = true; }, 3200);
      });
      current.onMessage('frame', (frame: Frame) => {
        if (room !== current) return;
        const prior = latest;
        priorFrame = prior;
        arrival = performance.now();
        latest = frame;
        const changed = !prior || prior.count !== frame.count || prior.started !== frame.started ||
          prior.ready[0] !== frame.ready[0] || prior.ready[1] !== frame.ready[1];
        onFrame(frame);
        if (!changed) return;
        hadPartner ||= frame.count === 2;
        status.textContent = frame.started ? 'Both gardeners are ready.' : frame.count === 2
          ? frame.ready[frame.seat] ? 'Waiting for your partner to get ready.' : 'Both gardeners are here. Choose Ready to play when you’re set.'
          : hadPartner ? 'Your partner disconnected. Wait for them to return, or leave the room.'
          : quick ? 'Looking for another gardener. You can cancel at any time.' : 'Waiting for your friend. Send them the invitation below.';
        sync();
      });
      current.send('ready');
    } catch (err) {
      if (ticket !== attempt) return;
      console.warn('Joining co-op failed', err);
      status.textContent = mode === 'code' ? 'Could not join. Check the code, or ask your friend for a fresh invitation to an open room.' : 'Could not open a room. Check your connection and try again.';
    } finally {
      if (ticket === attempt) { busy = false; sync(); }
    }
  }
  choices.forEach((choice, i) => {
    choice.onclick = () => { preferredGardener = i === 1 ? 1 : 0; sync(); };
  });
  get('different-room').onclick = () => {
    forgetInvite();
    status.textContent = '';
    sync();
    get('invite-friend').focus();
  };
  get('invite-friend').onclick = () => { creating = true; status.textContent = ''; sync(); choices[preferredGardener].focus(); };
  get('find-partner').onclick = () => void connect('quick');
  create.onclick = () => void connect('invite');
  join.onclick = () => void connect('code');
  code.oninput = sync;
  code.onkeydown = (e) => { if (e.key === 'Enter' && !join.disabled) void connect('code'); };
  confirm.onclick = () => { if (latest && !confirm.disabled) room?.send('lobby-ready', !latest.ready[latest.seat]); };
  leave.onclick = () => {
    ++attempt;
    busy = false;
    if (room) { leaving = true; voice.detach(); void room.leave(); }
    else { creating = quick = false; status.textContent = ''; sync(); get('invite-friend').focus(); }
  };
  lobby.addEventListener('lobby-back', e => {
    if (room && !latest?.started) { e.preventDefault(); leave.focus(); }
    else if (creating && !room || busy) { e.preventDefault(); leave.click(); }
  });
  if (invite) status.textContent = 'Your friend invited you. Select Join room to take the open seat.';
  sync();
  return {
    setInputAvailable(available: boolean) {
      if (inputAvailable === available) return;
      inputAvailable = available;
      if (!available && latest && !latest.started) room?.send('lobby-ready', false);
      sync();
    },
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
    worldLoading(status: string | null) {
      worldStatus = status;
      sync();
    },
    command(value: 'pause' | 'resume' | 'next' | 'restart' | 'skip') {
      room?.send('command', value);
    },
    input(i: Intent) {
      const now = performance.now(),
        key = JSON.stringify(i);
      if (room && latest?.started && (key !== previous || now - sent >= 170)) {
        room.send('input', i);
        previous = key;
        sent = now;
      }
    },
  };
}
