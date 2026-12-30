import assert from 'node:assert/strict';
import { test } from 'node:test';
import { duration, heights, look, shapeOf, tempo, tempoOf, tidy, together, TURN, turnOf, type RoutePoint } from './route.ts';

/** A square of 1 km, a point every 10 m */
const square: RoutePoint[] = Array.from({ length: 401 }, (_, index) => {
  const [side, along] = [Math.floor(index / 100) % 4, (index % 100) / 100];
  const [x, y] = index === 400 ? [0, 0] : [[along, 0], [1, along], [1 - along, 1], [0, 1 - along]][side];
  return [53.35 + (y * 1000) / 111_320, -6.25 + (x * 1000) / 111_320 / Math.cos((53.35 * Math.PI) / 180), 20 + y * 30, index * 5];
});

test('a square stays a square', () => {
  const shape = shapeOf(square, 401);
  const wide = Math.max(...shape.map(({ x }) => x)) - Math.min(...shape.map(({ x }) => x));
  const tall = Math.max(...shape.map(({ y }) => y)) - Math.min(...shape.map(({ y }) => y));
  assert.ok(Math.abs(wide / tall - 1) < 0.01);
  assert.deepEqual([Math.min(...shape.map(({ z }) => z)), Math.max(...shape.map(({ z }) => z))], [0, 1]);
});

test('however it is turned, it stays in the picture', () => {
  for (const upright of [0, 0.5, 1])
    for (let turn = 0; turn < 7; turn += 0.5)
      for (const { x, top, foot } of look(shapeOf(square, 90), 300, turn, upright))
        assert.ok(x >= 0 && x <= 300 && top >= 0 && foot <= 300 && top <= foot, `${turn} ${x} ${top} ${foot}`);
});

test('waiting does not draw a scribble', () => {
  const waiting: RoutePoint[] = Array.from({ length: 200 }, (_, index) => [53.35 + (index % 2) * 0.00001, -6.25, null, index]);
  assert.equal(tidy(waiting).length, 1);
  assert.deepEqual(shapeOf(tidy(waiting), 90), []);
  assert.equal(tidy(square).length, 401);
});

test('heights that cannot be true are not shown', () => {
  assert.equal(heights(square.map(([a, b, , d]) => [a, b, null, d])), null);
  assert.equal(heights(square.map(([a, b, , d]) => [a, b, 0, d])), null);
  assert.equal(heights(square.map(([a, b, , d]) => [a, b, -32768, d])), null);
  assert.ok(heights(square));
});

test('time, pace and heart rate', () => {
  assert.deepEqual([duration(3979), duration(1486), duration(59.6)], ['1:06:19', '24:46', '1:00']);
  assert.deepEqual(tempo('pace', 5.2, 1794), { name: 'Pace', value: '5:45', unit: '/km' });
  assert.equal(tempo('speed', 20, 3600)?.value, '20.0');
  assert.equal(tempo('swim', 1, 1200)?.value, '2:00');
  assert.equal(tempo('pace', 0, 600), null);
  assert.deepEqual(together([{ low: 90, high: 150, average: 120 }, null, { low: 80, high: 140, average: null }]), { low: 80, high: 150 });
  assert.equal(together([undefined]), null);
});

test('the pace of several together', () => {
  // 5 km in 25 minutes and 1 km in 8: 33 minutes for 6 km. Without a distance it does not count.
  const all = [{ km: 5, minutes: 25 }, { km: 1, minutes: 9, seconds: 480 }, { km: 0, minutes: 60 }];
  assert.equal(tempoOf(undefined, all), '5:30 /km');
  assert.equal(tempoOf('speed', [{ km: 20, minutes: 60 }]), '20.0 km/h');
  assert.equal(tempoOf('pace', [{ km: 0, minutes: 30 }]), '');
});

test('a path up a mountain and back lies across the page, whatever its direction, and a round one stays as it is', () => {
  const wide = (points: RoutePoint[]) => {
    const shape = shapeOf(points, 160);
    const across = look(shape, 300, turnOf(shape), 1).map(({ x }) => x);
    return (Math.max(...across) - Math.min(...across)) / 300;
  };
  for (let degrees = 0; degrees < 180; degrees += 15) {
    const [north, east] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
    // 3 km up, a little to the side, and down again
    const hike = Array.from({ length: 200 }, (_, index): RoutePoint => {
      const along = 0.027 * (index < 100 ? index / 100 : (200 - index) / 100);
      const aside = 0.0012 * Math.sin(index / 9);
      return [10 + along * north - aside * east, 20 + along * east + aside * north, 100 + along * 9000, index * 30];
    });
    assert.ok(wide(hike) > 0.79, `${degrees} degrees: only ${wide(hike).toFixed(2)} of the page`);
  }
  const round = Array.from({ length: 200 }, (_, index): RoutePoint => [10 + 0.01 * Math.sin(index / 31.8), 20 + 0.01 * Math.cos(index / 31.8), 50, index * 10]);
  assert.equal(turnOf(shapeOf(round, 160)), TURN);
});
