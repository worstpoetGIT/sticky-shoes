import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aimOn, change, earlier, picturesIn, planOn, planText, progress, type Planned } from './gym.ts';

const bench: Planned = { id: 'a', name: 'Bench press', sets: 2, reps: 10, kg: 60 };
const plank: Planned = { id: 'b', name: 'Plank', sets: 3, reps: 1, note: '60 seconds' };

test('the plan of a day and how much of it is done', () => {
  // 25 December 2026 is a Friday
  const settings = { gymDays: [5], gymPlan: { 5: [bench, plank], 1: [bench] } };
  assert.deepEqual([planOn('2026-12-25', settings).length, planOn('2026-12-28', settings).length, planOn('2026-12-25', { gymDays: [5] }).length], [2, 0, 0]);
  assert.deepEqual([aimOn('2026-12-25', { gymDays: [5], gymAims: { 5: 'Chest' } }), aimOn('2026-12-28', { gymDays: [5], gymAims: { 1: 'x' } })], ['Chest', '']);
  const set = (exercise: string, time: number) => ({ exercise, kg: 60, reps: 10, time });
  const { each, done } = progress([bench, plank], [set('bench press', 1), set('Bench press', 2), set('Plank', 3)]);
  assert.deepEqual([each.map(({ count }) => count), done], [[2, 1], 1]);
  assert.deepEqual([planText(bench), planText(plank)], ['2 × 10 · 60 kg', '3 × 1']);
});

test('changing a plan', () => {
  assert.deepEqual(earlier([bench, plank], 'b').map(({ id }) => id), ['b', 'a']);
  assert.deepEqual(earlier([bench, plank], 'a').map(({ id }) => id), ['a', 'b']);
  assert.deepEqual(change([bench, plank], 'a', { pictures: ['x.gif'] })[0].pictures, ['x.gif']);
  assert.deepEqual([...picturesIn({ 1: [{ ...bench, pictures: ['x.gif', 'y.jpg'] }], 2: [plank] })], ['x.gif', 'y.jpg']);
});
