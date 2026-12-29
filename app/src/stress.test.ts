import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayStart, moveDay } from './calc.ts';
import type { Data, Settings, Stress } from './data';
import { quipFor } from './quips.ts';
import { noticesOf } from './reminders.ts';
import { idOf, isLastOfMonth, lastByItself, summaryOf, thanBefore, toldOf, wantsLines } from './stress.ts';

/** A Thursday */
const TODAY = '2026-07-02';
const at = (hour: number, minute = 0) => hour * 60 + minute;
const data = (days: Record<string, Stress[]>, change: Partial<Settings> = {}, today = TODAY, nights: Record<string, number> = {}): Data => ({
  today, days: Object.fromEntries(Object.entries(days).map(([day, stress]) => [day, { goals: {}, stress }])),
  sleep: Object.keys(days).map((day) => ({ id: day, day, start: 0, end: dayStart(day).getTime() / 1000 + 7 * 3600, asleep: nights[day] ?? 450, stages: [] })),
  water: [], food: [], activity: [], lifts: [], setUp: 'yes', settings: { goals: { normal: {}, gym: {} }, profile: {}, target: {}, gymDays: [], reminders: { on: { meals: false, receipt: false, weigh: false } }, ...change },
}) as unknown as Data;
const day: Stress[] = [[at(3), 5], [at(8), 20], [at(11), 30], [at(15, 20), 70], [at(19), 40]];
const flat = (score: number): Stress[] => [[at(9), score], [at(13), score], [at(18), score]];

test('a day: only while awake, in parts, and how much of it was calm', () => {
  const found = summaryOf(data({ [TODAY]: day }), 'day')!;
  assert.deepEqual([found.average, found.word, found.high.score, found.high.minute, found.low.score, found.before], [40, 'Normal', 70, at(15, 20), 20, null]);
  assert.deepEqual(found.parts, [{ name: 'Morning', score: 25 }, { name: 'Afternoon', score: 70 }, { name: 'Evening', score: 40 }]);
  assert.deepEqual([found.shares.map(({ part }) => part), found.hardest?.name], [[25, 50, 25, 0], 'Afternoon']);
  assert.equal(summaryOf(data({ [TODAY]: day.slice(0, 3) }), 'day'), null, 'two are too few');
});

test('the shares are always 100 together', () => {
  for (let count = 3; count < 40; count++) {
    const { shares } = summaryOf(data({ [TODAY]: Array.from({ length: count }, (_, index): Stress => [at(8) + index, (index * 37) % 99 + 1]) }), 'day')!;
    assert.equal(shares.reduce((sum, { part }) => sum + part, 0), 100);
  }
});

test('against the time before', () => {
  const before = (score: number) => thanBefore(summaryOf(data({ [TODAY]: day, ...Object.fromEntries([1, 2, 3].map((back) => [moveDay(TODAY, -back), flat(score)])) }), 'day')!);
  assert.deepEqual([55, 25, 42].map(before), ['15 calmer than your usual (55)', '15 higher than your usual (25)', 'About the same as your usual (42)']);
});

test('a week, and what went with it', () => {
  // Monday to Sunday, 22 to 28 June: hard on Tuesday and Thursday, which are the gym days, both after a short night
  const scores = [30, 60, 32, 64, 28, 20, 22];
  const days = Object.fromEntries(scores.map((score, index) => [moveDay('2026-06-22', index), flat(score)]));
  const found = summaryOf(data(days, { gymDays: [2, 4] }, TODAY, { '2026-06-23': 300, '2026-06-25': 310 }), 'week', '2026-06-28')!;
  assert.deepEqual([found.days, found.average, found.hardest, found.calmest], [7, 37, { name: 'Thursday', score: 64 }, { name: 'Saturday', score: 20 }]);
  assert.deepEqual(found.with, ['After short nights: 62, on the others 26', 'On gym days: 62, on the others 26']);
  assert.deepEqual(summaryOf(data(days), 'week', '2026-06-28')!.with, [], 'no gym days and no short nights');
  assert.equal(summaryOf(data(days), 'week'), null, 'the week after has none');
});

test('a month goes from its first to its last day, by weekdays', () => {
  const days = { '2026-06-01': flat(40), '2026-06-08': flat(60), '2026-06-30': flat(30), '2026-07-01': flat(90) };
  const found = summaryOf(data(days), 'month', '2026-06-15')!;
  assert.deepEqual([found.days, found.average, found.parts], [3, 43, [{ name: 'Monday', score: 50 }, { name: 'Tuesday', score: 30 }]]);
  assert.deepEqual(['2026-06-30', '2026-07-31', '2028-02-28', '2028-02-29', '2026-07-30'].map(isLastOfMonth), [true, true, false, true, false]);
});

test('when the watch measured last by itself', () => {
  assert.deepEqual(lastByItself(data({ [TODAY]: [[at(20), 38, 1]], '2026-06-28': [[at(9, 6), 31]] })), { day: '2026-06-28', minute: at(9, 6) });
  assert.equal(lastByItself(data({ [TODAY]: [[at(20), 38, 1]] })), null);
});

test('other words every evening, and our own numbers', () => {
  const seen = new Set<string>();
  for (let index = 0; index < 143; index++) {
    const { title, line } = quipFor('day', 'Normal', moveDay(TODAY, index));
    assert.ok(!/\d/.test(title + line));
    seen.add(title + line);
  }
  assert.equal(seen.size, 143, 'no two evenings alike for months');
  const all = data({ [TODAY]: day });
  const { line } = quipFor('day', 'Normal', TODAY);
  assert.equal(toldOf(all, 'day', TODAY).body, `40 on average. Peak 70 at 15:20, calmest 20 at 08:00. ${line}`);
  const google = { [idOf('day', TODAY)]: { mood: 'Normal' as const, title: 'Toast, golden brown', line: 'Butter optional.' } };
  assert.deepEqual(toldOf(all, 'day', TODAY, google), { title: 'Toast, golden brown', body: '40 on average. Peak 70 at 15:20, calmest 20 at 08:00. Butter optional.' });
  // Written for a normal day, and then it became a hard one
  assert.notEqual(toldOf(data({ [TODAY]: flat(90) }), 'day', TODAY, google).title, 'Toast, golden brown');
  assert.match(toldOf(data({}), 'day', TODAY).body, /too little of you/);
});

const notes = (all: Data, now: Date) => noticesOf(all, now.getTime()).filter(({ kind }) => kind.startsWith('stress')).map(({ id, time }) => [id, new Date(time * 1000).getHours()]);
test('every evening at nine, the week on Monday at nine, the month on its last evening', () => {
  const found = notes(data({ [TODAY]: day }), new Date(2026, 6, 2, 12));
  assert.deepEqual([found.length, found[0], found.find(([id]) => String(id).startsWith('stressweek'))], [8, ['stress-2026-07-02', 21], ['stressweek-2026-07-06', 9]]);
  assert.deepEqual(notes(data({}, {}, '2026-07-31'), new Date(2026, 6, 31, 20)).slice(0, 2), [['stress-2026-07-31', 21], ['month-2026-07-31', 21]]);
  const monday = data(Object.fromEntries([30, 60, 32, 64, 28, 20, 22].map((score, index) => [moveDay('2026-06-29', index), flat(score)])), {}, '2026-07-06');
  assert.match(noticesOf(monday, new Date(2026, 6, 6, 8).getTime())[0].body, /^37 on average\. Hardest: Thursday \(64\)\. Calmest: Saturday \(20\)\. /);
  assert.deepEqual(notes({ ...monday, settings: { ...monday.settings, watch: 'none' } }, new Date(2026, 6, 6, 8)), [], 'a phone measures no stress');
});

test('new words are asked for in the hour before, once for each kind of day', () => {
  const all = data({ [TODAY]: day });
  const wants = (hour: number, minute = 0, written = {}) => wantsLines(all, new Date(2026, 6, 2, hour, minute), { day: at(21), week: at(9) }, written).map(({ report, mood }) => `${report} ${mood}`);
  assert.deepEqual([wants(19, 59), wants(20), wants(20, 59), wants(21)], [[], ['day Normal'], ['day Normal'], []]);
  assert.deepEqual(wants(20, 30, { [idOf('day', TODAY)]: { mood: 'Normal' } }), []);
  assert.deepEqual(wants(20, 30, { [idOf('day', TODAY)]: { mood: 'High' } }), ['day Normal']);
  const monday = data({ '2026-07-05': flat(30) }, {}, '2026-07-06');
  assert.deepEqual(wantsLines(monday, new Date(2026, 6, 6, 7), { day: at(21), week: at(9) }, {}).map(({ report, day }) => [report, day]), [['week', '2026-07-05']]);
});
