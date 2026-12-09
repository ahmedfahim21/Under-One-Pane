import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { roofKit } from '../src/render/roof-kit.ts';
import { mechanismSounds } from '../src/audio/mechanisms.ts';
import { newSession } from '../src/campaign/session.ts';

test('each scanned surface keeps consistent texel density across differently sized box faces', () => {
  const scans = Array.from({ length: 3 }, () => ({
    map: new T.Texture(), normalMap: new T.Texture(), roughnessMap: new T.Texture(),
  }));
  const [roofSlate, landingSlate, wornSteel] = scans;
  const { box, mats } = roofKit({ iron: wornSteel, roofSlate, landingSlate, wornSteel });
  const root = new T.Group();
  for (const [name, scan, tile] of [
    ['roofSlate', roofSlate, 3], ['landingSlate', landingSlate, 2], ['wornSteel', wornSteel, 1.35],
  ]) {
    const material = mats[name];
    for (const channel of ['map', 'normalMap', 'roughnessMap']) assert.equal(material[channel], scan[channel]);
    const mesh = box(root, material, 0, 0, 0, 6, .2, 3);
    const uv = mesh.geometry.attributes.uv;
    assert.ok(Math.abs(uv.getX(9) - 6 / tile) < 1e-6);
    assert.ok(Math.abs(uv.getY(8) - 3 / tile) < 1e-6);
    assert.deepEqual(mesh.scale.toArray(), [6, .2, 3]);
  }
});

test('the planter has distinct pickup and set-down cues and saved progress stays quiet', () => {
  const sound = mechanismSounds();
  const s = newSession();
  s.chapter = 'shutter';
  s.shutter.won = true;
  s.passage.won = true;
  assert.deepEqual(sound(s, false), []);
  s.delivery.phase = 'carry';
  assert.deepEqual(sound(s, false), [{ id: 'planter-lift', side: 0, gain: 1 }]);
  assert.deepEqual(sound(s, false), []);
  s.delivery.phase = 'label';
  assert.deepEqual(sound(s, false), [{ id: 'planter-set', side: 0, gain: 1 }]);
  assert.deepEqual(mechanismSounds()(s, false), []);
  s.delivery.phase = 'received';
  assert.deepEqual(sound(s, false), []);
});
