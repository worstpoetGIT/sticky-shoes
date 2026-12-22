import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Activity, Data, Day } from './data';
import { countStreak, streaksOf } from './streaks.ts';

const today = '2026-12-22';
const goals = { move: 0, exercise: 0, stand: 0, steps: 8000 };
const day = (steps: number | null, full = true, goal = 8000): Day =>
  ({ steps, calories: null, distance: null, exercise: null, stand: null, goals: { ...goals, steps: goal }, full });
const workout = (id: string, type: string, minutes = 30) => ({ id, day: id.slice(0, 10), time: 0, type, minutes, km: 0, calories: 0 }) as Activity & { id: string };
const data = (change: Partial<Data>): Data => ({
  today, days: {}, sleep: [], water: [], food: [], activity: [],
  settings: { goals: { normal: goals, gym: goals }, gymDays: [], water: 2000, sleep: 0, food: 0, bottle: 750, profile: { born: 0, height: 0, weight: 0, sex: '' } },
  ...change,
});
const find = (all: Data, id: string) => streaksOf(all).find((streak) => streak.id === id);

test('today does not break a streak, yesterday does', () => {
  const kept = (days: string[]) => countStreak((id) => days.includes(id), '2026-12-15', today);
  assert.deepEqual(kept(['2026-12-20', '2026-12-21']), { now: 2, best: 2, today: false });
  assert.deepEqual(kept(['2026-12-20', '2026-12-21', today]), { now: 3, best: 3, today: true });
  assert.deepEqual(kept(['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-20']), { now: 0, best: 3, today: false });
});

test('steps: a day still in the watch or without a goal is passed over, a missed one is not', () => {
  const days = { '2026-12-18': day(9000), '2026-12-19': day(100, true, 0), '2026-12-20': day(8000), '2026-12-21': day(300, false), [today]: day(10, false) };
  assert.equal(find(data({ days }), 'steps')?.now, 2);
  assert.equal(find(data({ days: { ...days, '2026-12-21': day(300) } }), 'steps')?.now, 0);
  assert.equal(find(data({ days: { '2026-11-01': day(9000) } }), 'steps')?.now, 0);
});

test('water adds up to the goal of the day', () => {
  const glass = (id: string, ml: number) => ({ id, day: id.slice(0, 10), time: 0, ml });
  const water = [glass('2026-12-20', 1999), glass('2026-12-21a', 1250), glass('2026-12-21b', 750), glass('2026-12-22', 2000)];
  assert.deepEqual([find(data({ water }), 'water')?.now, find(data({ water }), 'water')?.today], [2, true]);
  assert.equal(find(data({ water, settings: { ...data({}).settings, water: 0 } }), 'water')?.now, 3);
});

test('workouts: all together, indoors, outdoors and every sport', () => {
  const all = streaksOf(data({ activity: [
    workout('2026-12-19', 'strength'), workout('2026-12-20', 'outdoor_walk'), workout('2026-12-21', 'outdoor_walk'),
    workout('2026-12-22', 'strength', 2),
  ] }));
  const now = Object.fromEntries(all.map(({ id, now, best }) => [id, [now, best]]));
  assert.deepEqual([now.workouts, now.outdoor, now.indoor, now.outdoor_walk, now.strength, now.yoga], [[3, 3], [2, 2], [0, 1], [2, 2], [0, 1], [0, 0]]);
  assert.deepEqual(all.slice(-24, -22).map(({ id }) => id), ['outdoor_walk', 'strength']);
});
