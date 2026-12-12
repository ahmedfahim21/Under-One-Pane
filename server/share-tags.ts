import type { Invitation } from '../src/online/protocol.ts';

// What a pasted link shows in chat apps and search results. The card URL carries a content
// version, so apps that cache previews by URL pick up a redrawn card.

const escape = (text: string) => text.replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
export const gameDescription = 'A two-player co-op adventure across stormy rooftops. Get the last seeds on the block home before the storm. Free in your browser, online or split screen.';
const cardAlt = 'Under One Pane: two gardeners carry a crate of seeds past a lit palm house in the rain';

// Use the same share slot as the two player pages without sending their inline assets.
// Match preview fetchers specifically. In-app browsers still need the playable page or handoff.
const previewAgent = /\b(?:Twitterbot|facebookexternalhit|Facebot|meta-externalfetcher|LinkedInBot|Discordbot|Slackbot(?:-LinkExpanding)?|TelegramBot|SkypeUriPreview|Pinterestbot|redditbot|Cardyb|Mastodon|Embedly)\b|^WhatsApp\b/i;
const previewPage: [string, string] = [
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Under One Pane</title>',
  '</head><body><h1>Under One Pane</h1><p>' + escape(gameDescription) + '</p></body></html>',
];
export function socialPreview(agent: string) {
  return previewAgent.test(agent) ? previewPage : null;
}

export function shareTags(origin: string, room: string | null, invitation: Invitation | null, cardVersion: string) {
  const open = invitation?.open ?? null;
  const title = open === null ? 'Under One Pane: a two-player co-op adventure' : (invitation?.team ?? 'A friend') + ' saved you a seat';
  const description = open === null
    ? gameDescription
    : 'Join your friend in Under One Pane, a two-player co-op adventure across the rooftops. Opens in your browser, nothing to install.';
  const home = origin + '/';
  const url = open !== null && room ? home + '?room=' + encodeURIComponent(room) : home;
  const image = origin + '/share-card.jpg?v=' + cardVersion;
  const meta = [
    ['name', 'description', description],
    ['property', 'og:type', 'website'],
    ['property', 'og:site_name', 'Under One Pane'],
    ['property', 'og:locale', 'en_US'],
    ['property', 'og:title', title],
    ['property', 'og:description', description],
    ['property', 'og:url', url],
    ['property', 'og:image', image],
    ['property', 'og:image:type', 'image/jpeg'],
    ['property', 'og:image:width', '1200'],
    ['property', 'og:image:height', '630'],
    ['property', 'og:image:alt', cardAlt],
    ['name', 'twitter:card', 'summary_large_image'],
    ['name', 'twitter:title', title],
    ['name', 'twitter:description', description],
    ['name', 'twitter:image', image],
    ['name', 'twitter:image:alt', cardAlt],
  ].map(([key, name, value]) => `<meta ${key}="${name}" content="${escape(value)}">`).join('');
  // Search engines read the game itself; invitations point back to the one public page.
  const game = {
    '@context': 'https://schema.org',
    '@type': 'VideoGame',
    name: 'Under One Pane',
    description: gameDescription,
    url: home,
    image: origin + '/share-card.jpg',
    genre: ['Adventure', 'Puzzle', 'Co-op'],
    playMode: ['CoOp', 'MultiPlayer'],
    numberOfPlayers: { '@type': 'QuantitativeValue', value: 2 },
    gamePlatform: 'Web browser',
    applicationCategory: 'Game',
    operatingSystem: 'Any',
    inLanguage: 'en',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
    author: { '@type': 'Person', name: 'Fahim Ahmed', url: 'https://ahmedfahim.dev/' },
  };
  return `<link rel="canonical" href="${escape(home)}">` + meta +
    `<script type="application/ld+json">${JSON.stringify(game).replace(/</g, '\\u003c')}</script>`;
}
