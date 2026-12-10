import { serverUrl } from '../online/address.ts';

// Counting beacons for the game's own server. No cookies or identifiers are sent.
function beacon(path: string, body?: string) {
  const sent = navigator.sendBeacon(serverUrl(path), body === undefined ? undefined : new Blob([body], { type: 'application/json' }));
  if (!sent) console.warn('Under One Pane could not queue a usage count for ' + path);
}

export function reportVisit(page: 'game' | 'phone') {
  beacon('/api/visit', JSON.stringify({
    page,
    referrer: document.referrer || undefined,
    campaign: new URLSearchParams(location.search).get('utm_source') ?? undefined,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  }));
}

export function reportEvent(name: 'local-start') {
  beacon('/api/events/' + name);
}
