import assert from 'node:assert/strict';
import test from 'node:test';
import { graphicsLevel, renderPixelRatio, resolutionGovernor } from '../src/render/quality.ts';
import { decodePreferences, defaults } from '../src/ui/preferences.ts';

// A simulated GPU: frame time scales with the pixel count, never faster than a 60 Hz display.
const play = (governor, fullFrameMs, totalMs) => {
  const changes = [];
  for (let t = 0; t < totalMs; ) {
    const frameMs = Math.max(1000 / 60, fullFrameMs * governor.scale ** 2);
    t += frameMs;
    if (governor.frame(frameMs)) changes.push([Math.round(t / 1000), Number(governor.scale.toFixed(3))]);
  }
  return changes;
};

test('each level caps the shared drawing buffer and the shadow map', () => {
  assert.deepEqual(graphicsLevel('auto'), graphicsLevel('high'));
  assert.deepEqual([graphicsLevel('high').shadow, graphicsLevel('balanced').shadow, graphicsLevel('low').shadow], [2048, 1024, 512]);
  assert.equal(renderPixelRatio(1920, 1080, 1), 1, 'never above the display');
  assert.equal(renderPixelRatio(1920, 1080, 2), 2, '1080p at 2x is exactly 4K');
  assert.equal(renderPixelRatio(1920, 1080, 2, graphicsLevel('low').pixels), Math.sqrt((1600 * 900) / (1920 * 1080)));
  assert.equal(renderPixelRatio(1920, 1080, 1, graphicsLevel('high').pixels, 0.5), 0.5);
});

test('auto quality keeps fast machines sharp and steps slow ones down within seconds', () => {
  assert.deepEqual(play(resolutionGovernor(), 12, 60000), [], 'a machine with headroom keeps full resolution');
  assert.deepEqual(play(resolutionGovernor(), 30, 3000), [[1, 0.85], [2, 0.722]], 'one step per slow second until it keeps up');
  const hopeless = resolutionGovernor();
  play(hopeless, 200, 30000);
  assert.equal(hopeless.scale, 0.5, 'never below half resolution');
  assert.equal(hopeless.frame(5000), false, 'a long stall such as a tab switch is ignored');
  hopeless.reset();
  assert.equal(hopeless.scale, 1);
});

test('auto quality returns to full resolution once the load passes', () => {
  const governor = resolutionGovernor();
  play(governor, 30, 3000);
  assert.ok(governor.scale < 1);
  assert.deepEqual(play(governor, 10, 3000), [], 'waits for a calm spell first');
  play(governor, 10, 10000);
  assert.equal(governor.scale, 1);
});

test('a machine at the edge retries a sharper picture less and less often', () => {
  const changes = play(resolutionGovernor(), 22, 180000);
  const tries = changes.filter(([, scale]) => scale === 1).map(([at]) => at);
  const gaps = tries.slice(1).map((at, i) => at - tries[i]);
  assert.deepEqual(gaps, [9, 18, 33, 62], 'each failed try doubles the wait, up to a minute');
  for (const at of tries) assert.ok(changes.some(([back, scale]) => back === at + 1 && scale === 0.85), 'a failed try costs one slow second');
});

test('the graphics choice is saved and unknown values fall back to Auto', () => {
  assert.equal(defaults.graphics, 'auto');
  assert.deepEqual(decodePreferences(JSON.stringify({ graphics: 'low' })), { ...defaults, graphics: 'low' });
  assert.deepEqual(decodePreferences(JSON.stringify({ graphics: 'ultra' })), defaults);
});
