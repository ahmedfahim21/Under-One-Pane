export type AssetManifest = { url: string; size: number; entries: Record<string, [offset: number, length: number]> };
export type AssetPack = ReturnType<typeof downloadAssetPack>;

// Streams the asset file into one buffer and reports bytes received against the manifest size,
// which stays correct even if a proxy compresses the response.
export function downloadAssetPack(manifest: AssetManifest, fetchPack: (url: string) => Promise<Response> = fetch) {
  let pack: Uint8Array<ArrayBuffer> | undefined;
  let received = 0;
  const listeners = new Set<(received: number, total: number) => void>();
  const emit = () => listeners.forEach((listener) => listener(received, manifest.size));

  async function download() {
    const response = await fetchPack(manifest.url);
    if (!response.ok || !response.body) throw new Error(`The game files could not be downloaded (HTTP ${response.status}).`);
    const bytes = new Uint8Array(manifest.size);
    const reader = response.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (received + value.length > manifest.size) throw new Error('The game files are larger than expected. Reload to fetch the current version.');
      bytes.set(value, received);
      received += value.length;
      emit();
    }
    if (received !== manifest.size) throw new Error(`The game files stopped downloading at ${received} of ${manifest.size} bytes.`);
    pack = bytes;
  }

  const ready = download();
  return {
    ready,
    onProgress(listener: (received: number, total: number) => void) {
      listeners.add(listener);
      listener(received, manifest.size);
      return () => listeners.delete(listener);
    },
    ids(prefix: string) {
      return Object.keys(manifest.entries).filter((id) => id.startsWith(prefix));
    },
    // A view into the shared download. Copy it before handing it to an API that takes ownership.
    bytes(id: string) {
      if (!pack) throw new Error(`Game asset ${id} was requested before the download finished.`);
      const entry = manifest.entries[id];
      if (!entry) throw new Error(`Game asset ${id} is missing from the download.`);
      return pack.subarray(entry[0], entry[0] + entry[1]);
    },
  };
}
