import type { Invitation } from '../src/online/protocol.ts';

// What a pasted invitation link shows in chat apps.

const gardeners = ['Ivo, the seed launcher', 'Nell, the hand-cranked fan'];
const escape = (text: string) => text.replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');

export function shareTags(origin: string, room: string | null, invitation: Invitation | null) {
  const open = invitation?.open ?? null;
  const title = open === null ? 'Under One Pane' : (invitation?.team ?? 'A friend') + ' saved you a seat';
  const description = open === null
    ? 'A two-player browser adventure: get the last seeds on the block home before the storm.'
    : 'Play ' + gardeners[open] + ', in Under One Pane, a two-player adventure across the rooftops. Opens in your browser, nothing to install.';
  const url = origin + '/' + (open !== null && room ? '?room=' + encodeURIComponent(room) : '');
  return [
    ['name', 'description', description],
    ['property', 'og:type', 'website'],
    ['property', 'og:site_name', 'Under One Pane'],
    ['property', 'og:title', title],
    ['property', 'og:description', description],
    ['property', 'og:url', url],
    ['property', 'og:image', origin + '/share-card.jpg'],
    ['property', 'og:image:width', '1200'],
    ['property', 'og:image:height', '630'],
    ['property', 'og:image:alt', 'Ivo and Nell carrying seeds past the lit palm house in the rain'],
    ['name', 'twitter:card', 'summary_large_image'],
  ].map(([key, name, value]) => `<meta ${key}="${name}" content="${escape(value)}">`).join('');
}
