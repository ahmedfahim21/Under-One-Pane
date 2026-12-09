export function invitationLink(href: string, room?: string | null) {
  const url = new URL(href);
  url.search = '';
  url.hash = '';
  if (room) url.searchParams.set('room', room);
  return url.href;
}

export function shareControls(share: HTMLButtonElement, copy: HTMLButtonElement, field: HTMLInputElement, status: HTMLElement, message = () => '') {
  share.hidden = typeof navigator.share !== 'function';
  share.onclick = async () => {
    const url = field.value;
    try {
      await navigator.share({ title: 'Under One Pane', text: message() || undefined, url });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      console.info('Device sharing unavailable', error);
      status.textContent = 'Use Copy link or select the address below.';
      field.select();
    }
  };
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(field.value);
      status.textContent = 'Link copied. Paste it to your friend.';
    } catch (error) {
      console.info('Clipboard unavailable', error);
      field.select();
      status.textContent = 'The address is selected. Use your device’s Copy command.';
    }
  };
}
