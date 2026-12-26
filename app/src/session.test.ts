import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { climbOf, during, guessCalories, type Minute } from './calc.ts';

test('only the minutes outside the pauses count', () => {
  // 100 steps and 5 kcal a minute, from 10:00 to 10:10
  const minutes = Array.from({ length: 10 }, (_, index): Minute => [600 + index, 100, 5, 80, 120 + index, null, null]);
  const at = (minute: number) => minute * 60;
  const found = during(minutes, 0, [[at(600), at(603)], [at(606.5), at(608)]]);
  assert.deepEqual([found.steps, found.calories, found.distance, found.covered], [450, 22.5, 360, 270]);
  assert.deepEqual(found.beats, [120, 121, 122, 126, 127]);
  assert.equal(during([], 0, [[0, 60]]).covered, 0);
});

test('guessed calories are in the right region', () => {
  const run = { effort: 9.5 };
  assert.equal(guessCalories(run, 70, 3600, 10, 0), 665);
  assert.equal(guessCalories(run, 70, 3600, 5, 0), 193); // walked
  assert.ok(guessCalories(run, 70, 7200, 8, 600) > 2 * guessCalories(run, 70, 7200, 8, 0));
  assert.equal(guessCalories({ effort: 4 }, 70, 3600, 0, 0), 210);
});

test('a climb is what goes up, without the noise', () => {
  assert.equal(climbOf([10, 11, 10, 12, 10, 11]), 0);
  assert.equal(climbOf([10, 20, 30, 15, 25]), 30);
  assert.equal(climbOf([]), 0);
});

test('what the app and the widgets share is the same in both places', () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
  for (const file of ['LiveAttributes.swift', 'WidgetStore.swift'])
    assert.equal(read(`../modules/sticky-core/ios/${file}`), read(`../targets/_shared/${file}`));
});

test('the glass footer has the same tabs as the app', () => {
  const text = (file: string) => readFileSync(new URL(file, import.meta.url), 'utf8');
  const [, tabs] = /const TABS[^=]*= \[([\s\S]*?)\n\];/.exec(text('../App.tsx'))!;
  const [, names] = /static let names = \[(.*)\]/.exec(text('../modules/sticky-core/ios/Dock.swift'))!;
  assert.deepEqual([...tabs.matchAll(/name: '(\w+)'/g)].map((one) => one[1]), [...names.matchAll(/"(\w+)"/g)].map((one) => one[1]));
});
