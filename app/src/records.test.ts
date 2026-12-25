import assert from 'node:assert/strict';
import test from 'node:test';
import { beatenBy, fastest, personalOf } from './records.ts';
import type { RoutePoint } from './route.ts';

/** North from nowhere in particular: seconds for every 100 metres */
const path = (paces: number[]): RoutePoint[] => {
  let [time, points] = [1000, [[52, -9, null, 1000]] as RoutePoint[]];
  paces.forEach((seconds, at) => points.push([52 + ((at + 1) * 0.1) / 111.32, -9, null, (time += seconds)]));
  return points;
};

test('the fastest kilometre is found in the middle', () => {
  const points = path([...Array(10).fill(40), ...Array(10).fill(30), ...Array(10).fill(45)]);
  assert.equal(fastest(points, 3, 1), 300);
  assert.equal(fastest(points, 3, 5), null, 'not long enough');
  assert.equal(fastest(points, 6, 1), null, 'a path that does not fit the distance');
  assert.equal(fastest([], 3, 1), null);
  assert.equal(fastest(path(Array(20).fill(1)), 2, 1), null, 'faster than anyone');
});

test('records are kept for everyone, and it is known what they beat', () => {
  const paths: Record<string, RoutePoint[]> = { a: path(Array(20).fill(40)), b: path(Array(20).fill(36)), c: path(Array(30).fill(50)) };
  const done = (id: string, day: string, type: string, km: number, seconds: number) => ({ id, day, type, km, minutes: 1, seconds });
  const activity = [
    done('c', '2026-01-03', 'outdoor_run', 3, 1500),
    done('a', '2026-01-01', 'outdoor_run', 2, 800),
    done('b', '2026-01-02', 'outdoor_run', 2, 720),
    done('d', '2026-01-04', 'yoga', 0, 600),
  ];
  const lift = (day: string, kg: number, reps: number) => ({ day, sets: [{ exercise: 'Squat', kg, reps, time: 0 }] });
  const all = personalOf(activity, { '2026-01-01': { steps: 9000 }, '2026-01-02': { steps: null } }, [lift('2026-01-02', 80, 5), lift('2026-01-01', 80, 3)], (id) => paths[id] ?? []);
  const of = (id: string) => all.find((one) => one.id === id);
  assert.deepEqual([of('run-1')?.value, of('run-1')?.day, of('run-1')?.before], [360, '2026-01-02', 400]);
  assert.deepEqual([of('run-far')?.value, of('run-far')?.activity, of('run-far')?.before], [3, 'c', 2]);
  assert.deepEqual([of('long')?.activity, of('steps')?.value, of('lift-squat')?.text], ['c', 9000, '80 kg × 5']);
  assert.deepEqual(beatenBy(all, 'c').map((one) => one.id), ['run-far', 'long']);
  assert.deepEqual(beatenBy(all, 'a'), []);
  assert.deepEqual(personalOf([], {}, [], () => []), []);
});
