// Where the game server lives. It is normally the page's own site; the static package names the
// public server on <html data-server>, because the site hosting those files cannot run rooms.
export const gameAddress = () => document.documentElement.dataset.server ?? location.href;
export const serverUrl = (path: string) => new URL(path, gameAddress()).href;
