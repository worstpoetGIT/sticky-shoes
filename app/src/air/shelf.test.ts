import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aheadOf, needsNew, shownWith } from './shelf.ts';

const NOON = new Date(2026, 11, 28, 12, 30).getTime();
const ago = (minutes: number) => NOON - minutes * 60_000;

test('another provider is shown from the shelf at once, and never an empty page', () => {
  const held = { here: { at: ago(1), provider: 'google' as const }, home: { at: ago(3), provider: 'google' as const } };
  const shelf = { here: { at: ago(25), provider: 'meteo' as const }, home: { at: ago(300), provider: 'meteo' as const } };
  assert.deepEqual(shownWith(held, shelf, NOON), { here: shelf.here, home: held.home });
  assert.deepEqual(shownWith(held, {}, NOON), held);
  assert.deepEqual(shownWith({}, shelf, NOON).here, shelf.here);
});

test('what is from the shelf is still asked for anew', () => {
  assert.equal(needsNew({ at: ago(1), provider: 'google' }, 'google', NOON), false);
  assert.ok(needsNew({ at: ago(1), provider: 'google', light: true }, 'google', NOON));
  assert.ok(needsNew({ at: ago(1), provider: 'meteo' }, 'google', NOON));
  assert.ok(needsNew({ at: ago(1) }, 'google', NOON), 'from before build 25');
  assert.ok(needsNew({ at: ago(10), provider: 'google' }, 'google', NOON));
  assert.ok(needsNew(undefined, 'google', NOON));
});

test('the others are loaded ahead, at most every half an hour', () => {
  const shelf = { google: { at: ago(31) }, meteo: undefined };
  assert.deepEqual(aheadOf(['google', 'meteo'], 'meteo', (one) => shelf[one], NOON), ['google']);
  assert.deepEqual(aheadOf(['google', 'meteo'], 'google', (one) => shelf[one], NOON), ['meteo']);
  assert.deepEqual(aheadOf(['google', 'meteo'], 'google', () => ({ at: ago(29) }), NOON), []);
});
