import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SenaClassifier } from '../src/classifier.js';
import { toFeatures } from '../src/features.js';
import { SENAS } from '../src/senas.js';
import { syntheticResult, mulberry32 } from '../src/synthetic.js';

const IDS = SENAS.map((s) => s.id);

function calibrate(rng, { perLabel = 40, intensity = 1 } = {}) {
  const c = new SenaClassifier();
  for (const id of IDS) {
    for (let i = 0; i < perLabel; i++) c.addSample(id, toFeatures(syntheticResult(id, { rng, intensity })));
  }
  return c.fit();
}

function accuracy(c, rng, { perLabel = 50, intensity = 1 } = {}) {
  let ok = 0;
  let total = 0;
  for (const id of IDS) {
    for (let i = 0; i < perLabel; i++) {
      const p = c.predict(toFeatures(syntheticResult(id, { rng, intensity })));
      if (p.label === id) ok++;
      total++;
    }
  }
  return ok / total;
}

test('refuses to fit with fewer than two señas', () => {
  const c = new SenaClassifier();
  assert.equal(c.ready, false);
  c.addSample('neutral', [0, 0, 0]);
  assert.throws(() => c.fit(), /at least two/);
});

test('rejects samples with the wrong number of features', () => {
  const c = new SenaClassifier();
  c.addSample('neutral', [0, 0, 0]);
  assert.throws(() => c.addSample('tres', [1, 2]), /expected 3 features/);
});

test('tells all ten señas apart on fresh frames', () => {
  const c = calibrate(mulberry32(7));
  const acc = accuracy(c, mulberry32(99));
  assert.ok(acc > 0.97, `accuracy ${acc}`);
});

test('still works when you make the señas a bit weaker than during calibration', () => {
  const c = calibrate(mulberry32(7));
  const acc = accuracy(c, mulberry32(42), { intensity: 0.75 });
  assert.ok(acc > 0.9, `accuracy ${acc}`);
});

test('does not mix up the two sevens (mouth left vs right)', () => {
  const c = calibrate(mulberry32(3));
  const rng = mulberry32(5);
  for (let i = 0; i < 30; i++) {
    assert.equal(c.predict(toFeatures(syntheticResult('siete_espada', { rng }))).label, 'siete_espada');
    assert.equal(c.predict(toFeatures(syntheticResult('siete_oro', { rng }))).label, 'siete_oro');
  }
});

test('says "unknown" for a face it was never taught', () => {
  const c = calibrate(mulberry32(11));
  const weird = toFeatures(syntheticResult('neutral', { rng: mulberry32(1), noise: 0 })).map(() => 1);
  const p = c.predict(weird);
  assert.equal(p.label, null);
  assert.equal(p.confidence, 0);
});

test('a saved calibration predicts exactly like the original', () => {
  const c = calibrate(mulberry32(21), { perLabel: 15 });
  const copy = SenaClassifier.fromJSON(JSON.parse(JSON.stringify(c)));
  const rng = mulberry32(8);
  for (const id of IDS) {
    const x = toFeatures(syntheticResult(id, { rng }));
    assert.deepEqual(copy.predict(x), c.predict(x));
  }
});

test('rejects files that are not calibrations', () => {
  assert.throws(() => SenaClassifier.fromJSON({ hello: 'world' }), /not a Señómetro/);
});

test('removing a seña forgets its samples', () => {
  const c = calibrate(mulberry32(2), { perLabel: 5 });
  c.removeLabel('dos');
  assert.equal(c.counts().dos, undefined);
  assert.equal(c.labels.length, IDS.length - 1);
});

// Regression test for a bug found with a real webcam: frames 33 ms apart are
// nearly identical, so calibration looked "tighter" than real use, and after a
// change in posture every frame came back as unknown.
test('real-webcam conditions: near-identical calibration frames, then posture drift', async () => {
  const { recordingOffset } = await import('../src/synthetic.js');
  const { FEATURE_MIN_STD } = await import('../src/features.js');
  const rng = mulberry32(31);
  const c = new SenaClassifier({ minStd: FEATURE_MIN_STD });
  for (const id of IDS) {
    const offset = recordingOffset(rng); // one take = one fixed face, tiny jitter
    for (let i = 0; i < 45; i++) c.addSample(id, toFeatures(syntheticResult(id, { rng, noise: 0.004, offset })));
  }
  c.fit();

  let ok = 0;
  let unknown = 0;
  let total = 0;
  for (const id of IDS) {
    const offset = recordingOffset(rng, 0.03); // later: different moment, light, distance
    for (let i = 0; i < 40; i++) {
      const p = c.predict(toFeatures(syntheticResult(id, {
        rng, noise: 0.02, offset, posture: { roll: 0.12, pitch: 0.2 }, // leaning in, head tilted ~7°
      })));
      if (p.label === null) unknown++;
      if (p.label === id) ok++;
      total++;
    }
  }
  assert.ok(unknown / total < 0.05, `unknown rate ${(unknown / total).toFixed(2)}`);
  assert.ok(ok / total > 0.85, `accuracy ${(ok / total).toFixed(2)}`);
});
