// The phone's side against the real drink list of the watch app
import assert from 'node:assert/strict';
import { beforeEach, mock, test } from 'node:test';
import watch from '../../watch-app/drinks.js';
import { isSame, read, talk, type Drink } from './wrist.ts';

const NOW = new Date(2026, 11, 22, 16, 0).getTime();
type Row = { id: string; ml: number; time: number };
let phone: Map<string, Row | null>;
const onPhone = () => [...phone.values()].filter((row) => row !== null);
const both = () => [onPhone().reduce((total, row) => total + row.ml, 0), watch.total()];

const water = () => ({ day: '2026-12-22', goal: 3000, bottle: 750, drinks: onPhone() });
const news = () => watch.news(3000, 750);

/** Runs one whole conversation. `closed`: the app on the watch is. `lose`: messages that never arrive.
 * `first`: the watch speaks first, as at a tap there. Otherwise the phone does, as at a tap here. */
function sync({ closed = false, first = false, missing = false, lose = [] as string[] } = {}) {
  let result: string | undefined;
  const sent: string[] = [];
  const conversation = talk({
    tell: (text) => {
      assert.ok(text.length <= 1000, `${text.length} bytes`);
      const message = JSON.parse(text);
      sent.push(message.t);
      const missed = closed || missing || lose.includes(message.t);
      setTimeout(() => {
        conversation.answered(missing ? 200 : missed ? 206 : 207);
        if (missed) return;
        if (message.t === 'got') watch.got(message.k);
        if (message.t === 'today') watch.today(message);
        if (message.t === 'got' && news().e.length) conversation.heard(JSON.stringify(news()));
      }, 100);
    },
    save: (drinks: Drink[]) => {
      for (const [id, ml, time, gone] of drinks) {
        if (gone) phone.set(id, null);
        else if (!phone.has(id)) phone.set(id, { id, ml, time: time * 1000 });
      }
    },
    today: water,
    done: (problem, closed) => (result = closed ? 'left closed' : problem),
  });
  if (first) conversation.heard(JSON.stringify(news()));
  else conversation.start();
  // In steps: a timer set by another timer must get its turn
  for (let time = 0; time < 60_000 && result === undefined; time += 50) mock.timers.tick(50);
  assert.notEqual(result, undefined, 'it never ended');
  return { result, sent };
}

beforeEach(() => {
  mock.timers.reset();
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: NOW });
  phone = new Map();
  watch.load([]);
});

test('both sides end with the same drinks', () => {
  phone.set('p1', { id: 'p1', ml: 500, time: NOW });
  watch.add(750);
  watch.add(750);
  assert.equal(sync({ first: true }).result, '');
  assert.deepEqual(both(), [2000, 2000]);
  assert.equal(sync().result, '');
  assert.deepEqual(both(), [2000, 2000]);
});

test('taking back works from either side', () => {
  watch.add(750);
  phone.set('p1', { id: 'p1', ml: 500, time: NOW + 5000 });
  sync({ first: true });
  watch.undo(); // the newest one, which came from the phone
  sync({ first: true });
  assert.deepEqual(both(), [750, 750]);
  phone.set(onPhone()[0].id, null);
  sync();
  assert.deepEqual(both(), [0, 0]);
});

test('a lost confirmation loses and doubles nothing', () => {
  watch.add(750);
  assert.notEqual(sync({ first: true, lose: ['got'] }).result, '');
  assert.equal(watch.total(), 750);
  sync({ first: true });
  assert.deepEqual(both(), [750, 750]);
});

test('more drinks than fit in one message', () => {
  for (let count = 0; count < 37; count++) watch.add(250);
  assert.equal(sync({ first: true }).result, '');
  assert.deepEqual(both(), [37 * 250, 37 * 250]);
});

test('an app that was closed meanwhile is left alone, and one that is not there is told about', () => {
  watch.add(750);
  assert.deepEqual(sync({ closed: true }), { result: 'left closed', sent: ['today'] });
  assert.match(sync({ missing: true }).result!, /not on your watch/);
  assert.deepEqual(both(), [0, 750]);
});

test('opening the app on the watch brings both together, without a hello', () => {
  phone.set('p1', { id: 'p1', ml: 500, time: NOW });
  assert.deepEqual(sync({ first: true }), { result: '', sent: ['today'] });
  assert.deepEqual(both(), [500, 500]);
  watch.add(750);
  assert.deepEqual(sync({ first: true }), { result: '', sent: ['got', 'today'] });
  assert.deepEqual(both(), [1250, 1250]);
});

test('yesterday is handed over, then forgotten', () => {
  watch.add(750);
  mock.timers.setTime(NOW + 86_400_000);
  assert.equal(watch.total(), 0);
  assert.equal(news().e.length, 1);
  watch.got(news().e.map((drink: Drink) => [drink[0], drink[3]]));
  assert.equal(watch.save().length, 0);
});

test('nonsense is not a drink', () => {
  assert.equal(read('{'), null);
  assert.equal(read('{"t":"water","ml":750}'), null);
  assert.deepEqual(read('{"t":"log","e":[["a",-5,1798000000,0],["b",750,1,0],7]}')?.e, []);
});

test('a drink on the phone goes to the watch in one message, and loses nothing that is new there', () => {
  watch.add(750);
  phone.set('p1', { id: 'p1', ml: 500, time: NOW });
  assert.deepEqual(sync(), { result: '', sent: ['today'] });
  assert.deepEqual(both(), [500, 1250]);
  sync({ first: true });
  assert.deepEqual(both(), [1250, 1250]);
});

test('an open app that shows the same needs no answer', () => {
  const same = () => isSame(read(JSON.stringify(news()))!, water());
  assert.ok(same());
  phone.set('p1', { id: 'p1', ml: 500, time: NOW });
  assert.ok(!same());
  sync();
  assert.ok(same());
  watch.add(750);
  assert.ok(!same());
  sync({ first: true });
  assert.ok(same());
  phone.set('p1', null);
  assert.ok(!same());
  assert.ok(!isSame(read(JSON.stringify(watch.news(3000, 500)))!, { ...water(), drinks: onPhone() }));
});
