import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tallySVG } from '../src/anotador.js';

const sticks = (svg) => (svg.match(/class="stick"/g) ?? []).length;

test('draws one matchstick per point', () => {
  for (const n of [0, 1, 4, 5, 6, 15]) assert.equal(sticks(tallySVG(n)), n);
});

test('groups of five sit side by side', () => {
  assert.match(tallySVG(5), /viewBox="0 0 40 30"/);
  assert.match(tallySVG(6), /viewBox="0 0 80 30"/);
});

test('ignores nonsense counts', () => {
  assert.equal(sticks(tallySVG(-3)), 0);
  assert.equal(sticks(tallySVG(2.7)), 2);
});
