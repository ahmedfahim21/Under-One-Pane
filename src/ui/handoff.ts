import { invitationLink, shareControls } from './share-link.ts';
import { get } from './elements.ts';
import { reportVisit } from './visit.ts';

export function showHandoff() {
  reportVisit('phone');
  const room = new URL(location.href).searchParams.get('room');
  const field = get<HTMLInputElement>('handoff-link');
  field.value = invitationLink(location.href, room);
  if (room) {
    get('handoff-title').textContent = 'Take your invitation to a computer';
    get('handoff-copy').textContent = 'Send yourself this room link, then open it on a laptop or desktop with a keyboard or controller. Your friend can keep the room open while you switch.';
  }
  const share = get<HTMLButtonElement>('handoff-share'), copy = get<HTMLButtonElement>('handoff-clipboard');
  shareControls(share, copy, field, get('handoff-status'));
  (share.hidden ? copy : share).classList.add('primary-action');
}
