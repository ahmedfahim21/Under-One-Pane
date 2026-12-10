import { Client, type Room } from '@colyseus/sdk';
import { callouts, type Callout, type Frame, type Intent, type Seat } from './protocol.ts';
import { renderPoses } from './interpolate.ts';
import { invitationLink, shareControls } from '../ui/share-link.ts';
import { gameAddress, serverUrl } from './address.ts';
import { voiceChat } from './voice.ts';
import { get } from '../ui/elements.ts';
import type { Invitation } from './protocol.ts';
import { normalizeRoomCode } from './room-code.ts';
// Find a partner stays off until there are enough players for quick matches to pair anyone.
const matchmaking = false;
type InviteCheck = 'loading' | 'open' | 'full' | 'closed' | 'unchecked';
type SeatView = { state: string; text: string; ready?: boolean };
const gardenerNames = ['Ivo', 'Nell'];

export function onlineLobby(onFrame: (frame: Frame) => void, onExit: (reason: string) => void) {
  const voice = voiceChat();
  const lobby = get('online'),
    create = get<HTMLButtonElement>('create-room'),
    join = get<HTMLButtonElement>('join-room');
  const code = get<HTMLInputElement>('room-code'),
    status = get('room-status'),
    lead = get('lobby-lead'),
    leave = get<HTMLButtonElement>('leave-room');
  const choices = [get<HTMLButtonElement>('room-ivo'), get<HTMLButtonElement>('room-nell')];
  const pair = [get('pair-0'), get('pair-1')];
  const shareCard = get('room-share'),
    invitedCard = get('room-invited'),
    accept = get<HTMLButtonElement>('accept-invite'),
    different = get<HTMLButtonElement>('different-room');
  let preferredGardener: Seat = 0;
  const linked = new URL(location.href).searchParams.get('room');
  const invite = linked ? normalizeRoomCode(linked) : null;
  if (invite) code.value = invite;
  let invitation: Invitation | undefined;
  let inviteCheck: InviteCheck = 'loading';
  let room: Room | undefined;
  let latest: Frame | undefined;
  let priorFrame: Frame | undefined;
  let arrival = 0;
  let busy = false,
    previous = '',
    sent = 0;
  let quick = false, connected = false, attempt = 0;
  let leaving = false, inputAvailable = true;
  let hadPartner = false, usingInvite = !!invite;
  let calloutTimer: number | undefined;
  const signalMenu = get<HTMLDetailsElement>('room-signals');
  const notice = get('partner-callout');
  const voicePanel = get('voice-controls');
  get('find-partner').hidden = !matchmaking;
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
  shareControls(get('share-room'), get('copy-room'), address, get('share-status'), () => {
    const own = latest?.seat ?? preferredGardener;
    return `Come play Under One Pane with me. I’m ${gardenerNames[own]}, you’ll be ${gardenerNames[1 - own]}.`;
  });
  // Without a share sheet, copying the link is the main way to invite.
  get('copy-room').classList.toggle('primary-action', get('share-room').hidden);
  // Readiness waits until this player's game files are downloaded and the world is built.
  let worldStatus: string | null = 'Preparing the greenhouse…';
  function seatView(i: Seat): SeatView {
    if (room) {
      if (!latest) return { state: 'loading', text: '' };
      const ready = latest.ready[i];
      if (i === latest.seat) return { state: 'you', text: !connected ? 'You · Reconnecting' : ready ? 'You · Ready' : 'You · Setting up', ready };
      if (latest.count < 2) return hadPartner ? { state: 'away', text: 'Partner · Away' } : { state: 'open', text: quick ? 'Looking for a partner' : 'Waiting for your friend' };
      return { state: 'partner', text: ready ? 'Partner · Ready' : 'Partner · Setting up', ready };
    }
    if (usingInvite) {
      if (inviteCheck !== 'open' || invitation?.open == null) return { state: 'loading', text: '' };
      return i === invitation.open ? { state: 'invited', text: 'This seat is yours' } : { state: 'host', text: (invitation.team ?? 'Your friend') + ' · Waiting' };
    }
    return i === preferredGardener ? { state: 'pick-on', text: 'Your gardener' } : { state: 'pick-off', text: '' };
  }
  function leadLine() {
    if (room) {
      if (!latest || latest.started) return '';
      const partner = gardenerNames[1 - latest.seat];
      if (latest.count === 2) return latest.ready[latest.seat] ? `Waiting for ${partner} to get ready.` : `${partner} is here. Choose Ready to play when you’re set.`;
      if (hadPartner) return 'Your partner dropped out. Hold on for them, or leave the room.';
      return quick ? 'Looking for another gardener.' : 'Your room is open. Send the invite, then get set up while you wait.';
    }
    if (usingInvite) {
      if (inviteCheck === 'loading') return 'Checking your invitation…';
      if (inviteCheck === 'closed') return 'That room has closed. Open your own and send your friend a fresh invite.';
      if (inviteCheck === 'full') return 'That room already has both gardeners. Open your own and invite someone.';
      if (inviteCheck === 'unchecked') return 'A friend invited you to their room.';
      return `${invitation?.team ?? 'A friend'} saved you a seat. You play together, each on your own computer.`;
    }
    return 'Play together, each on your own computer. Start a room and send your friend the link, or join theirs with a code.';
  }
  function place(card: HTMLElement, seat: HTMLElement | undefined) {
    const slot = seat?.querySelector('.pair-slot');
    if (slot && card.parentElement !== slot) slot.append(card);
    if (!slot && card.parentElement !== lobby) status.before(card);
  }
  function sync() {
    const waiting = !!room && !latest?.started;
    const entry = !room && !usingInvite;
    const views = ([0, 1] as const).map(seatView);
    views.forEach((view, i) => {
      pair[i].dataset.state = view.state;
      const line = pair[i].querySelector<HTMLElement>('.pair-state')!;
      line.textContent = view.text;
      line.dataset.ready = String(!!view.ready);
      choices[i].disabled = !entry || busy;
      choices[i].setAttribute('aria-pressed', String(entry && i === preferredGardener));
    });
    lead.textContent = leadLine();
    get('room-pair').hidden = !!latest?.started;
    get('room-host').hidden = !entry || busy;
    const openSeat = views.findIndex((view) => view.state === 'open');
    shareCard.hidden = !room || quick || openSeat < 0;
    place(shareCard, pair[openSeat]);
    const canAccept = usingInvite && !room && !busy && (inviteCheck === 'open' || inviteCheck === 'unchecked');
    invitedCard.hidden = !canAccept;
    place(invitedCard, pair[views.findIndex((view) => view.state === 'invited')]);
    accept.textContent = inviteCheck === 'open' && invitation?.open != null ? `Join as ${gardenerNames[invitation.open]}` : 'Join the room';
    different.hidden = !usingInvite || !!room || busy || inviteCheck === 'loading';
    // When the invitation can't be used, opening a room of your own is the way forward.
    const deadInvite = inviteCheck === 'closed' || inviteCheck === 'full';
    different.classList.toggle('primary-action', deadInvite);
    different.textContent = deadInvite ? 'Open your own room' : 'Open your own room instead';
    join.disabled = !code.value.trim() || busy;
    leave.hidden = !room && !busy;
    leave.textContent = busy || quick && waiting && !hadPartner ? 'Cancel' : 'Leave room';
    get('room-setup').hidden = !room;
    signalMenu.hidden = !latest?.started;
    if (signalMenu.hidden) signalMenu.open = false;
    confirm.hidden = !waiting;
    confirm.disabled = !connected || !inputAvailable || latest?.count !== 2 || worldStatus !== null;
    const ownReady = latest && latest.ready[latest.seat];
    confirm.textContent = worldStatus ?? (!inputAvailable ? 'Choose an input to play' : ownReady ? 'Cancel ready' : 'Ready to play');
    get<HTMLButtonElement>('menu-play').disabled = busy || waiting;
    if (latest) {
      voice.partner(connected && latest.count === 2);
      placeCommunication();
    }
  }
  async function checkInvite(id: string) {
    try {
      const response = await fetch(serverUrl('/api/rooms/' + encodeURIComponent(id)), { cache: 'no-store' });
      if (response.status === 404) inviteCheck = 'closed';
      else if (!response.ok) throw new Error('HTTP ' + response.status);
      else {
        invitation = (await response.json()) as Invitation;
        inviteCheck = invitation.open === null ? 'full' : 'open';
      }
    } catch (error) {
      console.error('Could not check the invitation', error);
      inviteCheck = 'unchecked';
    }
    sync();
  }
  function forgetInvite() {
    usingInvite = false;
    invitation = undefined;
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
    quick = connected = hadPartner = false;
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
      const client = new Client(new URL(gameAddress()).origin);
      const current = mode === 'invite' ? await client.create('greenhouse', { gardener: preferredGardener, team: get<HTMLInputElement>('team-name').value.trim() })
        : quick ? await client.joinOrCreate('garden-quick') : await client.joinById(normalizeRoomCode(code.value));
      if (ticket !== attempt) { await current.leave(); return; }
      room = current;
      connected = true;
      status.textContent = '';
      voice.attach(current);
      current.reconnection.minUptime = 0;
      address.value = invitationLink(gameAddress(), current.roomId);
      get('invite-code').textContent = current.roomId;
      get('local-invite-note').hidden = !['localhost', '127.0.0.1', '[::1]'].includes(new URL(gameAddress()).hostname);
      current.onLeave(() => {
        if (room === current) clear(leaving ? '' : 'Room closed. Open a new room to play again.');
      });
      current.onDrop(() => {
        if (room !== current) return;
        connected = false;
        if (latest) {
          latest = { ...latest, count: 0, ready: [false, false], started: false };
          onFrame(latest);
        }
        status.textContent = 'Connection lost. Holding your seat while we reconnect…';
        sync();
      });
      current.onReconnect(() => {
        if (room !== current) return;
        connected = true;
        status.textContent = '';
        current.send('ready');
      });
      current.onError((_code, message) => {
        if (room === current) status.textContent = message || 'The room connection failed.';
      });
      current.onMessage('callout', ({ seat, value }: { seat: Seat; value: Callout }) => {
        if (room !== current || !latest?.started) return;
        notice.textContent = gardenerNames[seat] + ' · ' + callouts[value];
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
        sync();
      });
      current.send('ready');
    } catch (err) {
      if (ticket !== attempt) return;
      console.warn('Joining co-op failed', err);
      status.textContent = mode === 'invite' ? 'Could not open a room. Check your connection and try again.'
        : 'Could not join. The room may be full or closed. Ask your friend for a fresh invite, or open your own room.';
    } finally {
      if (ticket === attempt) { busy = false; sync(); }
    }
  }
  choices.forEach((choice, i) => {
    choice.onclick = () => { preferredGardener = i === 1 ? 1 : 0; sync(); };
  });
  different.onclick = () => {
    forgetInvite();
    status.textContent = '';
    sync();
    create.focus();
  };
  get('find-partner').onclick = () => void connect('quick');
  create.onclick = () => void connect('invite');
  accept.onclick = () => void connect('code');
  join.onclick = () => void connect('code');
  code.oninput = sync;
  code.onkeydown = (e) => { if (e.key === 'Enter' && !join.disabled) void connect('code'); };
  confirm.onclick = () => { if (latest && !confirm.disabled) room?.send('lobby-ready', !latest.ready[latest.seat]); };
  leave.onclick = () => {
    ++attempt;
    busy = false;
    if (room) { leaving = true; voice.detach(); void room.leave(); }
    else { quick = false; status.textContent = ''; sync(); create.focus(); }
  };
  lobby.addEventListener('lobby-back', e => {
    if (room && !latest?.started) { e.preventDefault(); leave.focus(); }
    else if (busy) { e.preventDefault(); leave.click(); }
  });
  if (invite) void checkInvite(invite);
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
