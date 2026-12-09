import assert from 'node:assert/strict';
import test from 'node:test';
import { advanceRun, clockRunning, clockTime, newRunClock } from '../src/campaign/run-clock.ts';
import { runStore } from '../src/persistence/run-store.ts';

const runId = '0c8f3b2a-1d4e-4f6a-9b7c-2e5d8a1f3c4b';
const match = (chapter) => ({
  reel: null,
  rideFilm: null,
  session: {
    chapter,
    passage: { won: false },
    state: { won: false },
    cart: { won: false },
    delivery: { phase: 'carry' },
  },
});
const step = (clock, m, ms = 100) => advanceRun(clock, m, clockRunning(clock, m), ms);
const win = (m) => {
  m.session.passage.won = true;
  if (m.session.chapter === 'bridge') m.session.state.won = true;
  else if (m.session.chapter === 'cart') m.session.cart.won = true;
  else m.session.delivery.phase = 'received';
};

test('chapter times add up to the campaign, with films and end cards off the clock', () => {
  const clock = newRunClock(runId);
  const m = match('bridge');
  m.reel = 'bridge';
  step(clock, m);
  assert.equal(clock.ms, 0, 'opening film is free');
  m.reel = null;
  for (let i = 0; i < 5; i++) assert.equal(step(clock, m), null);
  win(m);
  assert.deepEqual(step(clock, m), { chapter: 'bridge', ms: 500 }, 'once won, steps are off the clock');
  assert.equal(step(clock, m), null, 'recorded once');
  step(clock, m);
  assert.equal(clock.ms, 500);

  const cart = match('cart');
  for (let i = 0; i < 3; i++) step(clock, cart);
  cart.rideFilm = 'arrival';
  step(clock, cart);
  cart.rideFilm = null;
  win(cart);
  assert.deepEqual(step(clock, cart), { chapter: 'cart', ms: 300 });

  const shutter = match('shutter');
  for (let i = 0; i < 2; i++) step(clock, shutter, 250);
  win(shutter);
  assert.deepEqual(step(clock, shutter), { chapter: 'shutter', ms: 500, campaign: 1300 });
  assert.deepEqual(clock.chapters, { bridge: 500, cart: 300, shutter: 500 });
  assert.equal(clock.finished, 1300);
  assert.equal(clockRunning(clock, match('shutter')), false, 'a finished run stays stopped');
  assert.equal(clockTime(1300), '0:01.3');
  assert.equal(clockTime(61 * 60000 + 31500), '61:31.5');
});

test('a saved run is read back only when it is well formed, and the team name is kept', () => {
  const data = new Map();
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
  const store = runStore(() => storage);
  assert.equal(store.read(), null);
  const clock = { ...newRunClock(runId), ms: 1234.5, chapters: { bridge: 900 } };
  store.save(clock);
  assert.deepEqual(store.read(), clock);
  data.set('stormglass.run.v1', JSON.stringify({ ...clock, chapter: 'finale' }));
  assert.throws(() => store.read(), /Unrecognized/);
  data.set('stormglass.run.v1', JSON.stringify({ ...clock, runId: 'x' }));
  assert.throws(() => store.read(), /Unrecognized/);
  assert.equal(store.team(), '');
  store.saveTeam('Night Gardeners');
  assert.equal(store.team(), 'Night Gardeners');
});
