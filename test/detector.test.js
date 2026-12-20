import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SenaDetector } from '../src/detector.js';

const FRAME = 33; // ~30 fps

// Feeds a script like [['neutral', 500], ['tres', 400]] and returns fired events.
function run(script, detector = new SenaDetector(), confidence = 0.9) {
  const events = [];
  let t = 0;
  for (const [label, ms] of script) {
    for (let elapsed = 0; elapsed < ms; elapsed += FRAME) {
      const e = detector.push(label === 'noface' ? null : { label, confidence }, t);
      if (e) events.push(e.label);
      t += FRAME;
    }
  }
  return events;
}

test('a held seña fires exactly once', () => {
  assert.deepEqual(run([['neutral', 500], ['ancho_espada', 1200], ['neutral', 500]]), ['ancho_espada']);
});

test('a normal blink is not "close both eyes"', () => {
  assert.deepEqual(run([['neutral', 500], ['nada', 130], ['neutral', 500]]), []);
});

test('closing both eyes on purpose does count', () => {
  assert.deepEqual(run([['neutral', 500], ['nada', 700], ['neutral', 300]]), ['nada']);
});

test('low-confidence predictions are ignored', () => {
  assert.deepEqual(run([['tres', 1000]], new SenaDetector(), 0.3), []);
});

test('repeating a seña after relaxing fires twice', () => {
  assert.deepEqual(
    run([['neutral', 300], ['tres', 500], ['neutral', 400], ['tres', 500]]),
    ['tres', 'tres'],
  );
});

test('going straight from one seña to another fires both', () => {
  assert.deepEqual(run([['neutral', 300], ['ancho_basto', 500], ['siete_oro', 500]]), ['ancho_basto', 'siete_oro']);
});

test('one flickering frame in five does not break a seña', () => {
  const script = [['neutral', 300]];
  for (let i = 0; i < 6; i++) script.push(['dos', FRAME * 4], ['siete_oro', FRAME]);
  assert.deepEqual(run(script), ['dos']);
});

test('losing the face counts as neutral', () => {
  assert.deepEqual(run([['noface', 500], ['dos', 500], ['noface', 300], ['dos', 500]]), ['dos', 'dos']);
});

test('a passing head tilt is not envido, a deliberate one is', () => {
  assert.deepEqual(run([['neutral', 300], ['envido', 450], ['neutral', 400]]), []);
  assert.deepEqual(run([['neutral', 300], ['envido', 900], ['neutral', 400]]), ['envido']);
});

test('the displayed label ignores a blink but shows a held seña', () => {
  const d = new SenaDetector();
  run([['neutral', 300], ['nada', 130]], d);
  assert.equal(d.stable, 'neutral');
  run([['tres', 500]], d);
  assert.equal(d.stable, 'tres');
});

test('reset clears any half-held seña', () => {
  const d = new SenaDetector();
  run([['tres', 200]], d);
  d.reset();
  assert.equal(d.current, 'neutral');
});
