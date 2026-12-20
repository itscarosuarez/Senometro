// End to end without a camera: simulated face frames go through features,
// the classifier and the detector, and the right señas come out.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SenaClassifier } from '../src/classifier.js';
import { SenaDetector } from '../src/detector.js';
import { toFeatures, FEATURE_MIN_STD } from '../src/features.js';
import { SENAS } from '../src/senas.js';
import { syntheticResult, mulberry32 } from '../src/synthetic.js';

test('a simulated hand of truco is read correctly, blinks and all', () => {
  const rng = mulberry32(2026);
  const clf = new SenaClassifier({ minStd: FEATURE_MIN_STD });
  for (const { id } of SENAS) {
    for (let i = 0; i < 40; i++) clf.addSample(id, toFeatures(syntheticResult(id, { rng })));
  }
  clf.fit();

  const script = [
    ['neutral', 800],
    ['ancho_espada', 600],
    ['neutral', 400],
    ['nada', 120], // a natural blink
    ['neutral', 500],
    ['tres', 600],
    ['neutral', 300],
    ['envido', 700],
    ['neutral', 500],
  ];

  const detector = new SenaDetector();
  const events = [];
  let t = 0;
  for (const [id, ms] of script) {
    for (let e = 0; e < ms; e += 33, t += 33) {
      const x = toFeatures(syntheticResult(id, { rng, intensity: 0.85 }));
      const fired = detector.push(clf.predict(x), t);
      if (fired) events.push(fired.label);
    }
  }
  assert.deepEqual(events, ['ancho_espada', 'tres', 'envido']);
});
