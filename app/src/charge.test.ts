import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chargedAt, chargeOf, sayCharged, type Charge } from './charge.ts';

const at = (hour: number, minute = 0, day = 10) => new Date(2026, 2, day, hour, minute).getTime();
const after = (readings: [number, number][]) => readings.reduce<Charge | null>((charge, [level, time]) => chargeOf(charge, level, time), null);

test('without a charge that was seen, only what is sure', () => {
  assert.equal(sayCharged(null, at(9)), 'after the next charge');
  assert.equal(sayCharged(after([[60, at(8)], [58, at(12)]]), at(13)), 'before today 08:00');
});

test('one percent more is not a charge', () => {
  assert.equal(after([[60, at(8)], [59, at(9)], [60, at(10)]])?.last, undefined);
});

test('the time is when it stopped going up', () => {
  const charge = after([[31, at(8)], [32, at(8, 2)], [33, at(8, 4)], [70, at(8, 30)], [100, at(8, 55)], [100, at(9, 20)], [99, at(11)], [98, at(13)]]);
  assert.deepEqual(charge?.last, { to: 100, at: at(8, 55), after: at(8, 30) });
  assert.equal(sayCharged(charge, at(14)), '100% today at 08:55');
  assert.equal(sayCharged(charge, at(14, 0, 11)), '100% yesterday at 08:55');
  assert.equal(sayCharged(charge, at(14, 0, 14)), '100% Tue 10 Mar at 08:55');
});

test('taken off early', () => {
  const charge = after([[20, at(8)], [22, at(8, 3)], [64, at(8, 25)], [63, at(9)]]);
  assert.equal(sayCharged(charge, at(10)), '64% today at 08:25');
});

test('charged away from the phone: only what is sure', () => {
  assert.equal(sayCharged(after([[20, at(8, 10)], [91, at(14, 20)]]), at(15)), 'At least 91%, today 08:10 to 14:20');
  assert.equal(sayCharged(after([[20, at(22)], [100, at(7, 5, 11)]]), at(8, 0, 11)), '100%, yesterday 22:00 to today 07:05');
});

test('the next charge takes its place', () => {
  const charge = after([[20, at(8)], [22, at(8, 3)], [80, at(8, 25)], [40, at(20)], [43, at(20, 5)], [55, at(20, 20)], [54, at(21)]]);
  assert.equal(sayCharged(charge, at(22)), '55% today at 20:20');
});

test('short, for next to the battery', () => {
  const seen = after([[31, at(8)], [33, at(8, 4)], [70, at(8, 30)], [100, at(8, 55)], [99, at(11)]]);
  // 10 March 2026 is a Tuesday
  assert.deepEqual([at(14), at(1, 0, 11), at(9, 0, 16), at(9, 0, 17)].map((now) => chargedAt(seen, now)), ['Charged 08:55', 'Charged Tue 08:55', 'Charged Tue 08:55', 'Charged 10 Mar 08:55']);
  assert.equal(chargedAt(after([[20, at(8, 10)], [91, at(14, 20)]]), at(15)), 'Charged by 14:20');
  assert.deepEqual([chargedAt(null, at(9)), chargedAt(after([[60, at(8)], [58, at(12)]]), at(13)), chargedAt(after([[60, at(8)], [58, at(12)]]), at(13, 0, 11))], ['', 'Charged before 08:00', 'Charged before Tue 08:00']);
  // Kept by an older version of our app
  assert.equal(chargedAt(chargeOf({ low: 60, seen: at(8), up: false }, 58, at(12)), at(13)), 'Charged before 08:00');
});
