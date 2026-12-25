import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cellOf, COLUMNS, EDGE, fit, GAP } from './photo.ts';

test('always exactly 9:16, and everything is on it', () => {
  for (const art of [false, true])
    for (let rest = 50; rest < 3000; rest += 37) {
      const { width, height, art: size } = fit(rest, art);
      assert.equal(width * 16, height * 9);
      assert.ok(rest + size + 2 * EDGE <= height, `${rest} ${art}`);
      assert.ok(size <= width - 2 * EDGE);
      assert.ok(COLUMNS * cellOf(width) + (COLUMNS - 1) * GAP + 2 * EDGE <= width);
    }
});

test('a short page is not blown up, and the path takes the room that is left', () => {
  assert.deepEqual(fit(300, false), { width: 540, height: 960, art: 0 });
  assert.equal(fit(300, true).art, 492);
  assert.equal(fit(550, true).art, 362);
});

test('it only grows, so that measuring again comes to an end', () => {
  const first = fit(1200, false);
  assert.deepEqual(fit(1150, false, first.width), first);
});
