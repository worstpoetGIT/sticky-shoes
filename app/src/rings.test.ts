import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const { STEPS, drawing, names, symbol } = createRequire(import.meta.url)('../targets/live/rings.js');
const swift = readFileSync(new URL('../targets/live/Control.swift', import.meta.url), 'utf8');

test('a symbol for every state of the three rings, called as the widget calls them', () => {
  assert.equal(names().length, (STEPS + 1) ** 3);
  assert.equal(new Set(names().map((steps: number[]) => steps.join(''))).size, names().length);
  assert.ok(swift.includes(`steps = ${STEPS}.0`) && swift.includes('"rings-" + parts.joined()'));
});

test('every ring stays inside of its margins, and is only curves', () => {
  for (const steps of [[0, 0, 0], [1, 3, 5], [6, 6, 6]]) {
    const path: string = drawing(steps, [0, 0]);
    assert.match(path, /^[MCZ\d .-]+$/);
    // Where the curves go through. What pulls at them may lie outside.
    const points = path.split(/(?=[MC])/).map((piece) => piece.replace(/[MCZ]/g, '').trim().split(/\s+/).map(Number).slice(-2));
    assert.ok(points.every(([x, y]) => Math.hypot(x, y) <= 48.01), `${steps}`);
  }
  const file: string = symbol([1, 2, 3]);
  for (const id of ['Notes', 'Guides', 'Symbols', 'Ultralight-S', 'Regular-S', 'Black-S', 'left-margin-Regular-S', 'right-margin-Regular-S', 'Baseline-S', 'Capline-S', 'template-version']) assert.ok(file.includes(`id="${id}"`), id);
});
