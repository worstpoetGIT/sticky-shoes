import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LINE, linesOf, sizeFor } from './fit.ts';

const LONG = 'okay now, rain only 20 % likely, 10° and a light wind. it does not get better today'.split(' ');
test('a long sentence gets smaller until it fits, a short one stays as it is', () => {
  // As on an iPhone of 393 × 852
  assert.equal(linesOf(LONG, 28, 337), 4);
  for (const height of [60, 86, 120]) {
    const size = sizeFor(LONG, 28, 337, height);
    assert.ok(size < 28 && linesOf(LONG, size, 337) * size * LINE <= height, `${height}: ${size}`);
  }
  assert.equal(sizeFor(LONG, 28, 337, 200), 28);
  assert.equal(sizeFor(['be', 'more', 'duck'], 35, 337, 60), 35);
  assert.equal(sizeFor(LONG, 28, 337, 5), 12, 'never too small to be read');
});
