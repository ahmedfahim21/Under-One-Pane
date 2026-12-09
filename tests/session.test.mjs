import assert from 'node:assert/strict';
import test from 'node:test';
import { newSession, nextChapter, restartChapter } from '../src/campaign/session.ts';

test('both the approach and workshop must finish before a chapter advances', () => {
  const s = newSession();
  s.state.won = true;
  assert.equal(nextChapter(s), s);
  s.passage.won = true;
  const before = structuredClone(s);
  const next = nextChapter(s);
  assert.deepEqual(s, before);
  assert.equal(next.chapter, 'cart');
  assert.equal(next.state, s.state);
  assert.equal(next.shutter, s.shutter);
  assert.deepEqual(next, restartChapter(s, 'cart'));
  next.cart.won = true;
  next.passage.won = true;
  const last = nextChapter(next);
  last.shutter.won = true;
  last.passage.won = true;
  assert.equal(nextChapter(last), last);
  last.delivery.phase = 'received';
  assert.deepEqual(nextChapter(last), newSession());
});
test('restarting a chapter preserves the other two chapter histories', () => {
  const s = restartChapter(newSession(), 'cart');
  s.travelling = true;
  s.state.seed.rescues = 2;
  s.shutter.grown = 2;
  s.cart.next = 2;
  s.passage.loaded = 1;
  const before = structuredClone(s),
    next = restartChapter(s);
  assert.deepEqual(s, before);
  assert.equal(next.state, s.state);
  assert.equal(next.shutter, s.shutter);
  const fresh = restartChapter(newSession(), 'cart');
  assert.deepEqual(next, { ...fresh, state: s.state, shutter: s.shutter });
});
