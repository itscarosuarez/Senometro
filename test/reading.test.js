import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readHand } from '../src/reading.js';

test('keeps the last three card señas and ignores the rest', () => {
  const h = readHand(['tres', 'envido', 'dos', 'siete_oro', 'ancho_basto']);
  assert.deepEqual(h.cards, ['dos', 'siete_oro', 'ancho_basto']);
  assert.equal(h.envido, true);
});

test('ancho de espada plus another brava says retruco', () => {
  assert.match(readHand(['ancho_espada', 'siete_espada']).verdict.es, /retruco/);
});

test('ancho de espada alone says call truco', () => {
  assert.match(readHand(['ancho_espada', 'dos']).verdict.en, /Call truco/);
});

test('closing both eyes with no cards means fold', () => {
  const h = readHand(['nada']);
  assert.equal(h.nada, true);
  assert.match(h.verdict.es, /mazo/);
});

test('no señas yet means waiting', () => {
  assert.match(readHand([]).verdict.en, /Waiting/);
});

test('names the best brava', () => {
  assert.match(readHand(['tres', 'siete_oro']).verdict.es, /siete de oro/);
});
