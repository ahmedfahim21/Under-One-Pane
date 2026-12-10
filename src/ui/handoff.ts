import { invitationLink, shareControls } from './share-link.ts';
import { gameAddress } from '../online/address.ts';
import { get } from './elements.ts';
import { reportVisit } from './visit.ts';

// The trailer stays a local poster until it is tapped, so nothing loads from YouTube before then.
export const trailerId = '4HWPxJK5Zv0';
export const trailerEmbed = (id: string) =>
  'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&playsinline=1&rel=0';

function trailer() {
  // Sites that host the static package can forbid embedded players.
  if (document.documentElement.dataset.server) {
    get('trailer').remove();
    document.querySelector('.trailer-note')!.remove();
    return;
  }
  const play = get<HTMLButtonElement>('trailer-play');
  play.onclick = () => {
    const frame = document.createElement('iframe');
    frame.src = trailerEmbed(trailerId);
    frame.title = 'Under One Pane trailer';
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.allowFullscreen = true;
    // YouTube refuses embeds that send no referrer.
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    play.replaceWith(frame);
    frame.focus();
  };
}

export function showHandoff() {
  reportVisit('phone');
  trailer();
  const room = new URL(location.href).searchParams.get('room');
  const field = get<HTMLInputElement>('handoff-link');
  field.value = invitationLink(gameAddress(), room);
  if (room) {
    get('handoff-title').textContent = 'Take your invitation to a computer';
    get('handoff-copy').textContent = 'Send yourself this room link, then open it on a laptop or desktop with a keyboard or controller. Your friend can keep the room open while you switch.';
  }
  const share = get<HTMLButtonElement>('handoff-share'), copy = get<HTMLButtonElement>('handoff-clipboard');
  shareControls(share, copy, field, get('handoff-status'));
  (share.hidden ? copy : share).classList.add('primary-action');
}
