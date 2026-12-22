import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arranged, moved, movedTo, placed } from './order.ts';

const small = (id: string) => id === id.toLowerCase();

test('without a saved order the normal one is used, and unknown cards are left out', () => {
  assert.deepEqual(arranged(undefined, ['A', 'b', 'c']), ['A', 'b', 'c']);
  assert.deepEqual(arranged(['c', 'gone', 'A', 'b', 'c'], ['A', 'b', 'c']), ['c', 'A', 'b']);
});

test('a new card comes after the one it normally follows', () => {
  assert.deepEqual(arranged(['c', 'A'], ['A', 'b', 'c']), ['c', 'A', 'b']);
  assert.deepEqual(arranged(['c', 'b'], ['A', 'b', 'c', 'd']), ['A', 'c', 'd', 'b']);
});

test('two small cards share a row, one alone fills it', () => {
  const { boxes, height } = placed(['A', 'b', 'c', 'd', 'E'], small, 210, 50, 10);
  assert.deepEqual(boxes, {
    A: { x: 0, y: 0, width: 210 },
    b: { x: 0, y: 60, width: 100 },
    c: { x: 110, y: 60, width: 100 },
    d: { x: 0, y: 120, width: 210 },
    E: { x: 0, y: 180, width: 210 },
  });
  assert.equal(height, 230);
  assert.equal(placed([], small, 210, 50, 10).height, 0);
});

test('a held card takes the place under it, and then stays there', () => {
  const order = ['A', 'b', 'c'];
  const at = (now: string[], x: number, y: number) => movedTo(now, 'A', placed(now, small, 210, 50, 10).boxes, 50, x, y);
  const next = at(order, 50, 80);
  assert.deepEqual(next, ['b', 'A', 'c']);
  assert.equal(at(next, 50, 80), next);
  assert.deepEqual(at(next, 50, 140), ['b', 'c', 'A']);
  assert.equal(at(order, 50, 25), order);
  assert.equal(at(order, 50, 900), order);
});

test('moving keeps every card', () => {
  assert.deepEqual(moved(['A', 'b', 'c'], 'c', 0), ['c', 'A', 'b']);
  assert.deepEqual(moved(['A', 'b', 'c'], 'A', 2), ['b', 'c', 'A']);
});
