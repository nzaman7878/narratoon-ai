import assert from 'node:assert/strict';
import { test } from 'node:test';
import { frames, phrases, samplesPerFrame, sceneAt } from '../../../packages/visuals/src/router.js';

test('105 frames cover 3.5 seconds with no caption overlap or stale text', () => {
  assert.equal(frames * samplesPerFrame, 168000);
  for (let f = 0; f < frames; f++) {
    const expected = f < 3 || f >= 102 ? undefined : phrases[f < 45 ? 0 : 1].caption;
    assert.equal(sceneAt(f).caption, expected);
    assert.equal(sceneAt(f).router, f >= 3);
    assert.equal(sceneAt(f).server, f >= 45);
  }
});

test('packet starts with server reveal and travels once to the destination', () => {
  assert.equal(sceneAt(44).packet, null);
  assert.equal(sceneAt(45).packet, 0);
  for (let f = 46; f <= 101; f++) {
    assert.ok(sceneAt(f).packet! > sceneAt(f - 1).packet!);
  }
  assert.equal(sceneAt(101).packet, 1);
  assert.equal(sceneAt(102).packet, null);
  assert.throws(() => sceneAt(105), RangeError);
});
