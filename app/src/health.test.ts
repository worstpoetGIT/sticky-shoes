import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Minute } from './calc.ts';
import type { Data } from './data';
import { changesOf, entriesOf, hoursOf, type From, type HealthEntry } from './health.ts';

const TODAY = '2031-05-08';
const seconds = (day: string, hour: number, minute = 0) => new Date(`${day}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`).getTime() / 1000;
const NOW = seconds(TODAY, 15, 30);
const MINUTES: Minute[] = [[480, 100, 5, 70], [481, 50, 2, 35], [925, 60, 3, 40]];
const source = (change: Partial<From> = {}): From => ({ walks: true, title: () => 'Outdoor run', minutesOf: (day) => (day === TODAY ? MINUTES : []), days: [TODAY], ...change });
const data = (change: Partial<Data> = {}) => ({
  today: TODAY, days: {}, sleep: [], water: [{ id: 'w', day: TODAY, time: seconds(TODAY, 9) * 1000, ml: 500 }],
  food: [{ id: 'f', day: TODAY, time: seconds(TODAY, 13) * 1000, name: 'Dal', calories: 520, protein: 18 }], activity: [], lifts: [], settings: { weights: { [TODAY]: 80.2 } }, setUp: 'yes', ...change,
}) as unknown as Data;
const of = <Kind extends HealthEntry['kind']>(entries: HealthEntry[], kind: Kind) => entries.filter((entry): entry is Extract<HealthEntry, { kind: Kind }> => entry.kind === kind);

test('the hours add up to the day, and nothing lies in the future', () => {
  const all = hoursOf(TODAY, MINUTES, NOW);
  assert.deepEqual(of(all, 'steps').map(({ value }) => value), [150, 60]);
  assert.deepEqual(of(all, 'energy').map(({ value }) => value), [7, 3]);
  assert.ok(all.every(({ to }) => to <= NOW));
  assert.equal(of(all, 'steps')[1].to, NOW, 'the hour of now ends now');
});

test('an iPhone has told its steps already', () => {
  const kinds = new Set(entriesOf(data(), source({ walks: false }), NOW).map(({ kind }) => kind));
  for (const kind of ['steps', 'distance', 'energy'] as const) assert.ok(!kinds.has(kind), kind);
  for (const kind of ['water', 'food', 'weight'] as const) assert.ok(kinds.has(kind), kind);
});

test('workouts', () => {
  const all = entriesOf(data({
    activity: [{ id: 'a', day: TODAY, time: seconds(TODAY, 10) * 1000, type: 'outdoor_run', minutes: 30, km: 5.1, calories: 400 }, { id: 'later', day: TODAY, time: seconds(TODAY, 15, 20) * 1000, type: 'yoga', minutes: 30, km: 0, calories: 80 }] as unknown as Data['activity'],
  }), source(), NOW);
  assert.deepEqual(of(all, 'workout').map(({ id, from, to, metres }) => [id, to - from, metres]), [['workout-a', 1800, 5100]], 'one that is not over yet is not told');
});

test('only what is new or was changed is told, and what was deleted here is deleted there', () => {
  const entries = entriesOf(data(), source(), NOW);
  const first = changesOf(entries, {}, [TODAY], TODAY);
  assert.equal(first.write.length, entries.length);
  assert.equal(new Set(entries.map(({ id }) => id)).size, entries.length, 'every name is there once');
  const again = changesOf(entriesOf(data(), source(), NOW), first.after, [TODAY], TODAY);
  assert.deepEqual([again.write, again.remove], [[], []]);
  // More water: the same name, so it takes the place of the old one
  const more = changesOf(entriesOf(data({ water: [{ id: 'w', day: TODAY, time: seconds(TODAY, 9) * 1000, ml: 750 }] as Data['water'], food: [] }), source(), NOW), first.after, [TODAY], TODAY);
  assert.deepEqual(more.write.map(({ id }) => id), ['water-w']);
  assert.deepEqual(more.remove, [{ id: 'food-f', kind: 'food' }]);
  assert.equal(more.after['food-f'], undefined);
});

test('minutes that were not looked at stay, and what is long ago is let go', () => {
  const told = { 'steps-2031-05-01-8': ['x', '2031-05-01'], 'water-old': ['y', '2031-03-01'] } as Parameters<typeof changesOf>[1];
  const { remove, after } = changesOf(entriesOf(data(), source(), NOW), told, [TODAY], TODAY);
  assert.deepEqual(remove, []);
  assert.deepEqual(after['steps-2031-05-01-8'], ['x', '2031-05-01']);
  assert.equal(after['water-old'], undefined);
});
