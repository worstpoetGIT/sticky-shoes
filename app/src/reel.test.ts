import assert from 'node:assert/strict';
import { test } from 'node:test';
import { numberAt, pathAt, REEL, wallAt } from './reel.ts';
import { shapeOf, type RoutePoint } from './route.ts';

// Invented: around a square
const points = Array.from({ length: 80 }, (_, at): RoutePoint => [53 + Math.sin(at / 12) / 200, -6 + Math.cos(at / 12) / 200, 20 + at, at * 10]);
const shape = shapeOf(points, 160);

test('the path grows without a jump, is complete, and stays on the picture', () => {
  let before = pathAt(shape, 300, 0);
  assert.ok(before.length <= 2);
  for (let at = 0; at <= REEL; at += 1 / 30) {
    const now = pathAt(shape, 300, at);
    assert.ok(now.length >= before.length);
    assert.ok(now.every(({ x, top, foot }) => x >= 0 && x <= 300 && top >= 0 && foot <= 300 && top <= foot), `${at}`);
    const [a, b] = [before.at(-1)!, now.at(-1)!];
    assert.ok(Math.hypot(a.x - b.x, a.top - b.top) < 14, `${at}`);
    before = now;
  }
  assert.equal(before.length, shape.length + 1);
});

test('no holes in the wall: every piece of it runs the same way round', () => {
  for (const piece of wallAt(pathAt(shape, 300, REEL), 1).split('Z').filter(Boolean)) {
    const at = piece.slice(1).split('L').map((one) => one.split(' ').map(Number));
    const area = at.reduce((sum, [x, y], index) => sum + x * at[(index + 1) % 4][1] - at[(index + 1) % 4][0] * y, 0);
    assert.ok(area >= -2, `${area}`);
  }
});

test('every number is there in the end, and long enough to read it', () => {
  for (const path of [true, false])
    for (const count of [1, 3, 6]) {
      assert.equal(numberAt(0, count, 0, path), 0);
      for (let index = 0; index < count; index++) assert.equal(numberAt(index, count, REEL - 3, path), 1, `${index} of ${count}`);
    }
});
