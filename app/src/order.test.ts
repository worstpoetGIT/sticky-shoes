import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arranged, moved, movedTo, placed } from './order.ts';


test('without a saved order the normal one is used, and unknown cards are left out', () => {
  assert.deepEqual(arranged(undefined, ['A', 'b', 'c']), ['A', 'b', 'c']);
  assert.deepEqual(arranged(['c', 'gone', 'A', 'b', 'c'], ['A', 'b', 'c']), ['c', 'A', 'b']);
});

test('a new card comes after the one it normally follows', () => {
  assert.deepEqual(arranged(['c', 'A'], ['A', 'b', 'c']), ['c', 'A', 'b']);
  assert.deepEqual(arranged(['c', 'b'], ['A', 'b', 'c', 'd']), ['A', 'c', 'd', 'b']);
});

test('two cards share a row, and one alone is not wider', () => {
  const { boxes, height } = placed(['A', 'b', 'c'], 210, 50, 10);
  assert.deepEqual(boxes, {
    A: { x: 0, y: 0, width: 100 },
    b: { x: 110, y: 0, width: 100 },
    c: { x: 0, y: 60, width: 100 },
  });
  assert.equal(height, 110);
  assert.equal(placed([], 210, 50, 10).height, 0);
});

test('a held card takes the place under it, and then stays there', () => {
  const order = ['A', 'b', 'c'];
  const at = (now: string[], x: number, y: number) => movedTo(now, 'A', placed(now, 210, 50, 10).boxes, 50, x, y);
  const next = at(order, 160, 25);
  assert.deepEqual(next, ['b', 'A', 'c']);
  assert.equal(at(next, 160, 25), next);
  assert.deepEqual(at(next, 50, 80), ['b', 'c', 'A']);
  assert.equal(at(order, 50, 25), order);
  assert.equal(at(order, 50, 900), order);
});

test('moving keeps every card', () => {
  assert.deepEqual(moved(['A', 'b', 'c'], 'c', 0), ['c', 'A', 'b']);
  assert.deepEqual(moved(['A', 'b', 'c'], 'A', 2), ['b', 'c', 'A']);
});
