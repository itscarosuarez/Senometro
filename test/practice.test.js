import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PracticeSession } from '../src/practice.js';
import { mulberry32 } from '../src/synthetic.js';

const LABELS = ['ancho_espada', 'ancho_basto', 'tres', 'dos'];

test('every seña comes up before any repeats', () => {
  const s = new PracticeSession(LABELS, { rounds: 4, rng: mulberry32(1) });
  assert.deepEqual([...s.queue].sort(), [...LABELS].sort());
});

test('never asks for the same card twice in a row', () => {
  for (let seed = 0; seed < 50; seed++) {
    const s = new PracticeSession(LABELS, { rounds: 12, rng: mulberry32(seed) });
    for (let i = 1; i < s.queue.length; i++) assert.notEqual(s.queue[i], s.queue[i - 1], `seed ${seed}`);
  }
});

test('scores hits, misses and timeouts', () => {
  const s = new PracticeSession(['tres', 'dos'], { rounds: 4, rng: mulberry32(2) });
  const answers = [];
  while (!s.done) {
    const t = s.target;
    answers.push(t);
    if (answers.length === 1) s.record(t, 800);
    else if (answers.length === 2) s.record(t === 'tres' ? 'dos' : 'tres', 900);
    else if (answers.length === 3) s.record(null);
    else s.record(t, 1200);
  }
  const sum = s.summary();
  assert.equal(sum.rounds, 4);
  assert.equal(sum.hits, 2);
  assert.equal(sum.accuracy, 0.5);
  assert.equal(sum.avgMs, 1000);
  const timeouts = Object.values(sum.confusion).reduce((n, row) => n + (row.timeout ?? 0), 0);
  assert.equal(timeouts, 1);
});

test('cannot record after the last round', () => {
  const s = new PracticeSession(['tres'], { rounds: 1 });
  s.record('tres');
  assert.equal(s.done, true);
  assert.equal(s.target, null);
  assert.throws(() => s.record('tres'), /over/);
});

test('needs something to practise', () => {
  assert.throws(() => new PracticeSession([]), /nothing/);
});
