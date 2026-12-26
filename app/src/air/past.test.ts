import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fastestAt, weatherDuring } from './past.ts';
import { against, betterTurned, isRound, turned, wayHome, windHome } from './wind.ts';
import { lineOf } from '../liftLine.ts';

const T = Date.UTC(2026, 11, 24, 10) / 1000;
const hourly = { time: [0, 1, 2, 3].map((hour) => T + hour * 3600), temperature_2m: [8, 10, 12, 12], apparent_temperature: [5, 7, 9, 9], weather_code: [3, 3, 61, 2], cloud_cover: [90, 90, 90, 40], precipitation: [0, 0, 2, 0], wind_speed_10m: [20, 30, 40, 10], wind_gusts_10m: [30, 45, 50, 20], is_day: [1, 1, 1, 0] };

test('the weather in the middle of a workout, and the rain that fell in it', () => {
  // From half past ten to half past eleven: the rain began at eleven
  const had = weatherDuring({ hourly }, (T + 1800) * 1000, (T + 5400) * 1000)!;
  assert.deepEqual(had, { code: 61, temperature: 10, feels: 7, wind: 25, gust: 45, rain: 1, dark: false });
  assert.equal(weatherDuring({ hourly }, (T - 9000) * 1000, (T - 7200) * 1000), null);
  assert.equal(weatherDuring(null, 0, 1), null);
});

const run = (temperature: number, pace: number) => ({ km: 5, minutes: 0, seconds: pace * 5, weather: { code: 0, temperature, feels: null, wind: 5, gust: null, rain: 0, dark: false } });
test('fastest at some degrees, only when it is really so', () => {
  const all = [run(9, 330), run(10, 332), run(11, 335), run(20, 360), run(21, 365), run(22, 362), run(16, 350), run(17, 352)];
  assert.deepEqual(fastestAt(all), { from: 8, to: 12, pace: 332, usual: 351, count: 3 });
  assert.equal(fastestAt(all.slice(0, 7)), null, 'too few');
  assert.equal(fastestAt(all.map((one) => ({ ...one, seconds: 1700 }))), null, 'no difference');
  assert.equal(fastestAt(all.map(({ weather: _, ...one }) => one)), null, 'no weather');
});

const NORTH: [number, number][] = [[53, -6], [53.01, -6], [53.02, -6]];
test('the wind on the way home', () => {
  assert.ok(against(NORTH, 0) > 0.99 && against(NORTH, 180) < -0.99 && Math.abs(against(NORTH, 90)) < 0.01);
  const back: [number, number][] = [...NORTH, ...[...NORTH].reverse().slice(1)];
  assert.equal(windHome(back, { from: 0, speed: 25 }), 'behind');
  assert.equal(windHome(back, { from: 180, speed: 25 }), 'against');
  assert.equal(windHome(back, { from: 90, speed: 25 }), null);
  assert.equal(windHome(back, { from: 0, speed: 6 }), null, 'hardly any wind');
  // There and back is the same both ways round
  assert.equal(betterTurned(back, { from: 180, speed: 25 }), false);
  const [first] = wayHome(back);
  assert.ok(Math.abs(first[0] - 53.01333) < 1e-4, String(first));
});

test('a loop goes the way round that ends with the wind behind', () => {
  // North, a little west, south, and east again to the start
  const loop: [number, number][] = [[53, -6], [53.01, -6], [53.01, -6.05], [53, -6.05], [53, -6]];
  assert.ok(isRound(loop) && !isRound(NORTH));
  const west = { from: 270, speed: 30 };
  assert.equal(windHome(loop, west), 'behind');
  assert.equal(betterTurned(loop, west), false);
  const east = { from: 90, speed: 30 };
  assert.equal(windHome(loop, east), 'against');
  const other = turned({ line: loop, km: 5, heights: [[0, 10], [1000, 60], [5000, 10]] as [number, number][] });
  assert.deepEqual(other.line[1], loop[3]);
  assert.deepEqual(other.heights, [[0, 10], [4000, 60], [5000, 10]]);
});

test('whichever way it is given, the way chosen is never the worse one', () => {
  const loop: [number, number][] = [[53, -6], [53.004, -6.03], [53.02, -6.04], [53.03, -6.01], [53.012, -5.995], [53, -6]];
  let changed = 0;
  for (let from = 0; from < 360; from += 15) {
    const wind = { from, speed: 25 };
    const other = [...loop].reverse();
    if (betterTurned(loop, wind)) changed++;
    assert.ok(!(betterTurned(loop, wind) && betterTurned(other, wind)));
    if (betterTurned(loop, wind)) assert.ok(against(wayHome(other), from) < against(wayHome(loop), from));
  }
  assert.ok(changed > 3 && changed < 21, String(changed));
});

test('the kilos of an exercise over the months', () => {
  const set = (exercise: string, kg: number, reps: number) => ({ exercise, kg, reps, time: 0 });
  const lifts = [
    { day: '2026-03-01', sets: [set('Bench press', 60, 8), set('Bench press', 62.5, 4)] },
    { day: '2026-01-01', sets: [set('bench press', 50, 8), set('Pull-up', 0, 5)] },
    { day: '2026-02-01', sets: [set('Pull-up', 0, 8), set('Squat', 80, 5)] },
  ];
  const line = lineOf(lifts, 'Bench press')!;
  assert.deepEqual([line.points.map(({ value }) => value), line.points.map(({ x }) => x), line.change, line.unit], [[50, 62.5], [0, 1], 12.5, 'kg']);
  assert.ok(line.points[0].y > line.points[1].y);
  assert.deepEqual([lineOf(lifts, 'Pull-up')!.unit, lineOf(lifts, 'Pull-up')!.change], ['times', 3]);
  assert.equal(lineOf(lifts, 'Squat'), null);
});
