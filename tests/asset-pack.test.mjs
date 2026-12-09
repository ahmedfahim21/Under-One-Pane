import assert from 'node:assert/strict';
import test from 'node:test';
import { assetPack } from '../scripts/asset-pack.mjs';
import { downloadAssetPack } from '../src/assets/pack.ts';

const streamed = (bytes, chunk, status = 200) => async (url) => {
  streamed.requested = url;
  let at = 0;
  const body = new ReadableStream({
    pull(controller) {
      if (at >= bytes.length) return controller.close();
      controller.enqueue(bytes.subarray(at, at + chunk));
      at += chunk;
    },
  });
  return new Response(status === 200 ? body : null, { status });
};

test('the build packs assets back to back under a content-hashed name', () => {
  const pack = assetPack([['audio-bell', Buffer.from('ding')], ['model-cart', Buffer.from('wheels')]]);
  assert.match(pack.name, /^[0-9a-f]{16}\.pack$/);
  assert.equal(pack.bytes.toString(), 'dingwheels');
  assert.deepEqual(pack.manifest, {
    url: '/assets/' + pack.name,
    size: 10,
    entries: { 'audio-bell': [0, 4], 'model-cart': [4, 6] },
  });
  assert.notEqual(assetPack([['audio-bell', Buffer.from('dong')]]).name, assetPack([['audio-bell', Buffer.from('ding')]]).name);
  assert.throws(() => assetPack([['a', Buffer.from('x')], ['a', Buffer.from('y')]]), /Duplicate game asset a/);
});

test('the download reports every chunk against the manifest size and then serves each asset', async () => {
  const { bytes, manifest } = assetPack([['audio-bell', Buffer.from('ding')], ['model-cart', Buffer.from('wheels')], ['model-fan', Buffer.from('blades')]]);
  const pack = downloadAssetPack(manifest, streamed(new Uint8Array(bytes), 5));
  const seen = [];
  pack.onProgress((received, total) => seen.push([received, total]));
  assert.throws(() => pack.bytes('audio-bell'), /before the download finished/);
  await pack.ready;
  assert.equal(streamed.requested, manifest.url);
  assert.deepEqual(seen, [[0, 16], [5, 16], [10, 16], [15, 16], [16, 16]]);
  assert.equal(Buffer.from(pack.bytes('audio-bell')).toString(), 'ding');
  assert.equal(Buffer.from(pack.bytes('model-cart')).toString(), 'wheels');
  assert.equal(Buffer.from(pack.bytes('model-fan')).toString(), 'blades');
  assert.deepEqual(pack.ids('model-'), ['model-cart', 'model-fan']);
  assert.throws(() => pack.bytes('model-door'), /model-door is missing/);
  const late = [];
  pack.onProgress((received, total) => late.push([received, total]));
  assert.deepEqual(late, [[16, 16]]);
});

test('a failed, short or oversized download rejects with a reason the player can read', async () => {
  const manifest = { url: '/assets/x.pack', size: 6, entries: { a: [0, 6] } };
  await assert.rejects(downloadAssetPack(manifest, streamed(new Uint8Array(0), 1, 404)).ready, /could not be downloaded \(HTTP 404\)/);
  await assert.rejects(downloadAssetPack(manifest, streamed(new Uint8Array(4), 2)).ready, /stopped downloading at 4 of 6 bytes/);
  await assert.rejects(downloadAssetPack(manifest, streamed(new Uint8Array(8), 4)).ready, /larger than expected/);
});
