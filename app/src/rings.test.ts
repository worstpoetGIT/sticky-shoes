import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const { STEPS, drawing, letter, names, symbol } = createRequire(import.meta.url)('../targets/live/rings.js');
const swift = readFileSync(new URL('../targets/live/Control.swift', import.meta.url), 'utf8');

test('a symbol for every state of the three rings, called as the widget calls them', () => {
  const all: string[] = names().map((states: number[]) => states.map(letter).join(''));
  assert.equal(all.length, 12 * 12 * 8);
  assert.equal(new Set(all).size, all.length);
  assert.deepEqual([all[0], all.at(-1)], ['aaa', 'llh']);
  assert.ok(swift.includes(`steps = [${STEPS.map((steps: number) => steps.toFixed(1)).join(', ')}]`) && swift.includes('"rings-" + parts.joined()') && swift.includes('UInt8(97 + state)'));
});

/** Where the curves go through. What pulls at them may lie outside. */
const points = (path: string) => path.split(/(?=[MC])/).map((piece) => piece.replace(/[MCZ]/g, '').trim().split(/\s+/).map(Number).slice(-2));

test('every ring stays inside of its margins, and is only curves', () => {
  for (const states of [[0, 0, 0], [1, 1, 1], [2, 5, 3], [11, 11, 7]])
    for (const path of Object.values(drawing(states, [0, 0])).filter(Boolean) as string[]) {
      assert.match(path, /^[MCZ\d .-]+$/);
      assert.ok(points(path).every(([x, y]) => Math.hypot(x, y) <= 48.01), `${states}`);
    }
  const file: string = symbol([1, 2, 3]);
  for (const id of ['Notes', 'Guides', 'Symbols', 'Ultralight-S', 'Regular-S', 'Black-S', 'left-margin-Regular-S', 'right-margin-Regular-S', 'Baseline-S', 'Capline-S', 'template-version']) assert.ok(file.includes(`id="${id}"`), id);
  assert.equal(file.match(/hierarchical-0:primary" d=/g)?.length, 3);
  assert.equal(file.match(/hierarchical-1:secondary" d=/g)?.length, 3);
});

test('nothing done is only the empty rings, everything done has none left, and the two never touch', () => {
  assert.equal(drawing([0, 0, 0], [0, 0]).done, '');
  assert.equal(drawing([11, 11, 7], [0, 0]).left, '');
  for (let state = 1; state <= 11; state++) {
    const { done, left } = drawing([state, 0, 0], [0, 0]);
    const outside = points(left).filter(([x, y]) => Math.hypot(x, y) > 37);
    for (const [x, y] of points(done)) for (const [a, b] of outside) assert.ok(Math.hypot(x - a, y - b) > 1.5, `${state}`);
  }
});
