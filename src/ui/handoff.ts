import { invitationLink, shareControls } from './share-link.ts';
import { get } from './elements.ts';

export function showHandoff() {
  const room = new URL(location.href).searchParams.get('room');
  if (location.protocol === 'file:') {
    get('handoff-copy').textContent = 'Send this downloaded game file to your computer. Open it there for local co-op with a keyboard or controllers.';
    get('handoff-actions').hidden = true;
    get('page-links').hidden = true;
  } else {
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
}
