import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lastDays } from './calc.ts';
import { MEALS } from './foods.ts';
import { isIt, sharesOf, verdictOf } from './verdict.ts';

test('too little, right and too much of a meal', () => {
  assert.deepEqual([isIt(20, 260, 'snacks'), isIt(400, 260, 'snacks')], ['good', 'much'], 'nobody has too few snacks');
  assert.deepEqual([300, 449, 450, 600, 690, 691].map((kcal) => isIt(kcal, 600)), ['little', 'little', 'good', 'good', 'good', 'much']);
});

test('the meals of a day always make a whole day, and brunch is breakfast and lunch in one', () => {
  const of = (...eaten: Parameters<typeof sharesOf>[0]) => sharesOf(eaten).map(([name, share]) => [name, Math.round(share * 100)]);
  assert.deepEqual(of(), [['breakfast', 25], ['lunch', 40], ['dinner', 35]]);
  assert.deepEqual(of('brunch'), [['brunch', 65], ['dinner', 35]]);
  assert.deepEqual(of('breakfast', 'brunch'), [['breakfast', 25], ['brunch', 40], ['dinner', 35]]);
  assert.deepEqual(of('brunch', 'lunch'), [['brunch', 25], ['lunch', 40], ['dinner', 35]]);
  assert.deepEqual(of('breakfast', 'snacks'), [['breakfast', 23], ['lunch', 36], ['snacks', 10], ['dinner', 32]]);
  assert.deepEqual(of('brunch', 'snacks'), [['brunch', 59], ['snacks', 10], ['dinner', 32]]);
  for (let which = 0; which < 32; which++) {
    const all = sharesOf(MEALS.filter((_, at) => which & (1 << at)));
    assert.ok(Math.abs(all.reduce((sum, [, share]) => sum + share, 0) - 1) < 1e-9 && all.every(([, share]) => share > 0.09), `${which}`);
  }
});

test('the words change from meal to meal, and stay the same for one', () => {
  for (const is of ['little', 'good', 'much'] as const) {
    const say = (day: string, meal: (typeof MEALS)[number]) => verdictOf({ is, meal, day, losing: true, brutal: true });
    const all = lastDays('2031-05-08', 9).flatMap((day) => MEALS.map((meal) => say(day, meal)));
    all.slice(1).forEach((line, at) => assert.notEqual(line, all[at]));
    assert.equal(say('2031-05-08', 'lunch'), say('2031-05-08', 'lunch'));
  }
});

test('the brutal words are only for whoever asked for them, and only when they want to lose weight', () => {
  const body = /belly|fat|wedding|married|belt|feet|waist/;
  const days = lastDays('2031-05-08', 30);
  const said = (losing: boolean, brutal: boolean) => days.flatMap((day) => MEALS.map((meal) => verdictOf({ is: 'much', meal, day, losing, brutal })));
  assert.ok(said(true, true).some((line) => body.test(line)));
  for (const [losing, brutal] of [[true, false], [false, true], [false, false]]) assert.ok(said(losing, brutal).every((line) => !body.test(line)));
});
