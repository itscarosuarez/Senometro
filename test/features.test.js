import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toFeatures, headAngles, FEATURE_NAMES, BLENDSHAPES } from '../src/features.js';
import { matrixFromAngles, syntheticResult, mulberry32 } from '../src/synthetic.js';

test('no face means no features', () => {
  assert.equal(toFeatures(null), null);
  assert.equal(toFeatures({ faceBlendshapes: [] }), null);
  assert.equal(toFeatures({ faceBlendshapes: [{ categories: [] }] }), null);
});

test('maps blendshapes by name and drops gaze features', () => {
  const v = toFeatures({
    faceBlendshapes: [{
      categories: [
        { categoryName: '_neutral', score: 0.9 },
        { categoryName: 'eyeLookUpLeft', score: 0.8 },
        { categoryName: 'browInnerUp', score: 0.7 },
        { categoryName: 'mouthPucker', score: 0.3 },
      ],
    }],
  });
  assert.equal(v.length, FEATURE_NAMES.length);
  assert.equal(v[FEATURE_NAMES.indexOf('browInnerUp')], 0.7);
  assert.equal(v[FEATURE_NAMES.indexOf('mouthPucker')], 0.3);
  assert.ok(!FEATURE_NAMES.some((n) => n.startsWith('eyeLook')));
  assert.equal(v.reduce((a, b) => a + b, 0).toFixed(2), '1.00');
});

test('head angles survive a round trip through the transform matrix', () => {
  for (const angles of [
    { pitch: 0, yaw: 0, roll: 0 },
    { pitch: 0.2, yaw: -0.1, roll: 0.35 },
    { pitch: -0.3, yaw: 0.25, roll: -0.4 },
  ]) {
    const back = headAngles(matrixFromAngles(angles));
    for (const key of ['pitch', 'yaw', 'roll']) {
      assert.ok(Math.abs(back[key] - angles[key]) < 1e-9, `${key}: ${back[key]} vs ${angles[key]}`);
    }
  }
});

test('head tilt is a feature, but leaning forward (pitch) is not', () => {
  assert.deepEqual(FEATURE_NAMES.slice(BLENDSHAPES.length), ['headRoll']);
});

test('head tilt ends up in the headRoll feature', () => {
  const v = toFeatures(syntheticResult('envido', { rng: mulberry32(1), noise: 0 }));
  assert.ok(Math.abs(v[BLENDSHAPES.length] - 0.32) < 1e-9);
});
