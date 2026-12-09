import { downloadAssetPack, type AssetManifest, type AssetPack } from './pack.ts';

let pack: AssetPack | undefined;
const cacheName = 'under-one-pane-assets';

// Browsers' HTTP caches skip single files this large, so the pack is kept in Cache Storage.
// Cache Storage needs a secure context; on a plain-HTTP LAN address the pack is fetched every visit.
async function fetchPack(url: string) {
  if (!('caches' in globalThis)) return fetch(url);
  const cache = await caches.open(cacheName);
  const kept = await cache.match(url);
  if (kept) return kept;
  const response = await fetch(url);
  if (response.ok) {
    cache
      .put(url, response.clone())
      .then(async () => {
        for (const old of await cache.keys()) if (new URL(old.url).pathname !== url) await cache.delete(old);
      })
      .catch((error: unknown) => console.warn('Under One Pane could not keep its game files for the next visit', error));
  }
  return response;
}

// The download starts on first use. The game calls this as it boots; phones never get that far.
export function gameAssets() {
  if (pack) return pack;
  const manifest = document.getElementById('asset-manifest')?.textContent;
  if (!manifest) throw new Error('The page is missing its asset manifest.');
  pack = downloadAssetPack(JSON.parse(manifest) as AssetManifest, fetchPack);
  return pack;
}

export async function withAssetUrl<T>(id: string, type: string, use: (url: string) => Promise<T>) {
  const url = URL.createObjectURL(new Blob([gameAssets().bytes(id)], { type }));
  try {
    return await use(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}
