import { createHash } from 'node:crypto';

// Concatenates the game's binary assets into one cacheable file. The page carries the manifest:
// where the file is, how many bytes to expect, and each asset's [offset, length] inside it.
export function assetPack(entries) {
  const index = {};
  let size = 0;
  for (const [id, bytes] of entries) {
    if (id in index) throw new Error('Duplicate game asset ' + id);
    index[id] = [size, bytes.length];
    size += bytes.length;
  }
  const bytes = Buffer.concat(entries.map(([, data]) => data), size);
  const name = createHash('sha256').update(bytes).digest('hex').slice(0, 16) + '.pack';
  return { name, bytes, manifest: { url: '/assets/' + name, size, entries: index } };
}
