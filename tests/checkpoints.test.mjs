import assert from 'node:assert/strict';
import test from 'node:test';
import { checkpointStore } from '../src/persistence/checkpoints.ts';
import { newDelivery } from '../src/campaign/shutter/delivery.ts';
import { newPuzzle } from '../src/campaign/bridge/crossing.ts';
import { newCartRun } from '../src/campaign/freight/railway.ts';
import { newShutterRun } from '../src/campaign/shutter/footholds.ts';
import { newPassage } from '../src/campaign/workshop-state.ts';
import { newDistrict, stageCount } from '../src/campaign/rooftops/traversal.ts';
test('current and previous campaign saves round-trip without changing earned workshop progress', () => {
  const run = {
    chapter: 'cart',
    state: newPuzzle(),
    cart: newCartRun(),
    shutter: newShutterRun(),
    passage: newPassage('cart'),
    travelling: true,
    delivery: newDelivery(),
  };
  let stored = null;
  const storage = {
    getItem: () => stored,
    setItem: (k, s) => {
      stored = s;
    },
    removeItem: () => {
      stored = null;
    },
  };
  const checkpoint = checkpointStore(
    () => run,
    () => storage,
  );
  assert.equal(checkpoint.readCheckpoint(), null);
  run.passage.loaded = 2;
  checkpoint.saveCheckpoint();
  assert.deepEqual(checkpoint.readCheckpoint(), run);
  assert.equal(checkpoint.problem(), '');
  const legacy = structuredClone(run);
  delete legacy.passage.district;
  stored = JSON.stringify(legacy);
  assert.deepEqual(checkpoint.readCheckpoint(), {
    ...legacy,
    passage: { ...legacy.passage, district: newDistrict() },
  });
  legacy.passage.won = true;
  stored = JSON.stringify(legacy);
  assert.deepEqual(checkpoint.readCheckpoint(), {
    ...legacy,
    passage: { ...legacy.passage, district: { ...newDistrict(), stage: stageCount, workshopComplete: true } },
  });
  checkpoint.saveCheckpoint(true);
  assert.equal(checkpoint.readCheckpoint(), null);
});
