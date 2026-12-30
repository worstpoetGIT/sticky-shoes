import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const { STEPS, drawing, letter, names, symbol } = createRequire(import.meta.url)('../targets/live/rings.js');
const swift = readFileSync(new URL('../targets/live/Control.swift', import.meta.url), 'utf8');

test('a symbol for every state of the three rings, called as the widget calls them', () => {
  const all: string[] = names().map((states: number[]) => states.map(letter).join(''));
  assert.equal(all.length, 11 * 11 * 7);
  assert.equal(new Set(all).size, all.length);
  assert.deepEqual([all[0], all.at(-1)], ['aaa', 'kkg']);
  assert.ok(swift.includes(`steps = [${STEPS.map((steps: number) => steps.toFixed(1)).join(', ')}]`) && swift.includes('"rings-" + parts.joined()') && swift.includes('UInt8(97 + state)'));
});

/** Where the curves go through. What pulls at them may lie outside. */
const points = (path: string) => path.split(/(?=[MC])/).map((piece) => piece.replace(/[MCZ]/g, '').trim().split(/\s+/).map(Number).slice(-2));

test('every ring stays inside of its margins, and is only curves', () => {
  for (const states of [[0, 0, 0], [1, 1, 1], [2, 5, 3], [10, 10, 6]]) {
    const path: string = drawing(states, [0, 0]);
    assert.match(path, /^[MCZ\d .-]+$/);
    assert.ok(points(path).every(([x, y]) => Math.hypot(x, y) <= 48.01), `${states}`);
  }
  const file: string = symbol([1, 2, 3]);
  for (const id of ['Notes', 'Guides', 'Symbols', 'Ultralight-S', 'Regular-S', 'Black-S', 'left-margin-Regular-S', 'right-margin-Regular-S', 'Baseline-S', 'Capline-S', 'template-version']) assert.ok(file.includes(`id="${id}"`), id);
  assert.equal(file.match(/hierarchical-0:primary" d=/g)?.length, 3);
});

test('only what is done is drawn: three dots in the morning, and no empty tracks', () => {
  const parts = (states: number[]) => drawing(states, [0, 0]).match(/M[^M]+/g) as string[];
  const reach = (path: string) => Math.max(...points(path).map(([x]) => x)) - Math.min(...points(path).map(([x]) => x));
  assert.deepEqual([parts([0, 0, 0]).length, parts([10, 10, 6]).length], [3, 3]);
  assert.ok(parts([0, 0, 0]).every((path) => reach(path) < 11), 'dots');
  assert.ok(parts([10, 0, 0]).map(reach)[0] > 60);
  assert.ok(!/secondary|opacity:0\.3/.test(symbol([3, 3, 3])));
  const widgets = readFileSync(new URL('../targets/live/Widgets.swift', import.meta.url), 'utf8');
  assert.ok(!widgets.slice(widgets.indexOf('struct LockRings'), widgets.indexOf('struct LockView')).includes('opacity'));
});
