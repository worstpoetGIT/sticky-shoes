// The phone's side against the real drink list of the watch app
import assert from 'node:assert/strict';
import { beforeEach, mock, test } from 'node:test';
import watch from '../../watch-app/drinks.js';
import { isNews, read, talk, tellingOf, type Drink } from './wrist.ts';

const NOW = new Date(2026, 11, 22, 16, 0).getTime();
type Row = { id: string; ml: number; time: number };
let phone: Map<string, Row | null>;
const onPhone = () => [...phone.values()].filter((row) => row !== null);
const both = () => [onPhone().reduce((total, row) => total + row.ml, 0), watch.total()];

/** Runs one whole conversation. `closed`: hellos the watch app misses. `lose`: messages that never arrive. */
function sync({ open = false, wake = true, closed = 0, lose = [] as string[], pingCode = 202 as number | null } = {}) {
  let result: string | undefined;
  const sent: string[] = [];
  const conversation = talk({
    wake,
    ping: () => {
      sent.push('ping');
      open = true;
      setTimeout(() => conversation.answered(pingCode), 100);
    },
    tell: (text) => {
      assert.ok(text.length <= 1000, `${text.length} bytes`);
      const message = JSON.parse(text);
      sent.push(message.c ? 'today, close' : message.t);
      const missed = !open || (message.t === 'hello' && closed-- > 0) || lose.includes(message.t);
      setTimeout(() => {
        conversation.answered(missed ? 206 : 207);
        if (missed) return;
        if (message.t === 'got') watch.got(message.k);
        if (message.t === 'today') watch.today(message);
        if (message.t === 'hello' || (message.t === 'got' && watch.news().e.length)) conversation.heard(JSON.stringify(watch.news()));
      }, 100);
    },
    save: (drinks: Drink[]) => {
      for (const [id, ml, time, gone] of drinks) {
        if (gone) phone.set(id, null);
        else if (!phone.has(id)) phone.set(id, { id, ml, time: time * 1000 });
      }
    },
    today: () => ({ day: '2026-12-22', goal: 3000, bottle: 750, drinks: onPhone() }),
    done: (problem, closed) => (result = closed ? 'left closed' : problem),
  });
  conversation.start();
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
  assert.equal(sync().result, '');
  assert.deepEqual(both(), [2000, 2000]);
  assert.equal(sync().result, '');
  assert.deepEqual(both(), [2000, 2000]);
});

test('taking back works from either side', () => {
  watch.add(750);
  phone.set('p1', { id: 'p1', ml: 500, time: NOW + 5000 });
  sync();
  watch.undo(); // the newest one, which came from the phone
  sync();
  assert.deepEqual(both(), [750, 750]);
  phone.set(onPhone()[0].id, null);
  sync();
  assert.deepEqual(both(), [0, 0]);
});

test('a lost confirmation loses and doubles nothing', () => {
  watch.add(750);
  assert.notEqual(sync({ lose: ['got'] }).result, '');
  assert.equal(watch.total(), 750);
  sync();
  assert.deepEqual(both(), [750, 750]);
});

test('more drinks than fit in one message', () => {
  for (let count = 0; count < 37; count++) watch.add(250);
  assert.equal(sync().result, '');
  assert.deepEqual(both(), [37 * 250, 37 * 250]);
});

test('an app that opens slowly, one that stays closed, and none at all', () => {
  watch.add(750);
  assert.equal(sync({ closed: 2, pingCode: 201 }).result, '');
  assert.deepEqual(both(), [750, 750]);
  assert.match(sync({ closed: 9, pingCode: null }).result!, /Open Sticky Shoes/);
  assert.match(sync({ pingCode: 200 }).result!, /not on your watch/);
});

test('the app on the watch is only opened for a reason, and then closes itself', () => {
  watch.add(750);
  assert.deepEqual(sync({ wake: false }), { result: 'left closed', sent: ['hello'] });
  assert.deepEqual(both(), [0, 750]);
  assert.deepEqual(sync({ wake: false, open: true }), { result: '', sent: ['hello', 'got', 'today'] });
  assert.deepEqual(both(), [750, 750]);
  assert.deepEqual(sync().sent, ['hello', 'ping', 'hello', 'got', 'today, close']);
});

test('news for the watch: other drinks, another goal or bottle, but not a new day', () => {
  const water = (day: string, ids: string[], goal = 3000) => ({ day, goal, bottle: 750, drinks: ids.map((id) => ({ id, ml: 750, time: NOW })) });
  const told = tellingOf(water('2026-12-22', ['a', 'b']));
  assert.equal(isNews(water('2026-12-22', ['b', 'a']), told), false);
  assert.equal(isNews(water('2026-12-22', ['a']), told), true);
  assert.equal(isNews(water('2026-12-22', []), told), true);
  assert.equal(isNews(water('2026-12-22', ['a', 'b'], 2500), told), true);
  assert.equal(isNews(water('2026-12-23', []), told), false);
  assert.equal(isNews(water('2026-12-23', ['c']), told), true);
  assert.equal(isNews(water('2026-12-23', []), null), true);
});

test('yesterday is handed over, then forgotten', () => {
  watch.add(750);
  mock.timers.setTime(NOW + 86_400_000);
  assert.equal(watch.total(), 0);
  assert.equal(watch.news().e.length, 1);
  watch.got(watch.news().e.map((drink: Drink) => [drink[0], drink[3]]));
  assert.equal(watch.save().length, 0);
});

test('nonsense is not a drink', () => {
  assert.equal(read('{'), null);
  assert.equal(read('{"t":"water","ml":750}'), null);
  assert.deepEqual(read('{"t":"log","e":[["a",-5,1798000000,0],["b",750,1,0],7]}')?.e, []);
});
