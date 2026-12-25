import assert from 'node:assert/strict';
import { test } from 'node:test';
import { distance, say, shortWay, tapper } from './lead.ts';

test('how far, and then what', () => {
  const at = (metres: number, side: 'left' | 'right' | 'back' = 'right') => say({ planned: true, left: 900, bearing: 0, turn: [metres, side] });
  assert.deepEqual(at(103), { far: '100 m', then: 'then turn right', sign: 'right' });
  assert.deepEqual(at(9, 'left'), { far: 'Now', then: 'turn left', sign: 'left' });
  assert.deepEqual(at(48, 'back'), { far: '50 m', then: 'then turn around', sign: 'back' });
  assert.deepEqual(say({ planned: true, left: 1240, bearing: 0, turn: null }), { far: '1.2 km', then: 'then you are there', sign: 'straight' });
  assert.equal(say({ planned: true, left: 9, bearing: 0, turn: null })?.sign, 'there');
  assert.deepEqual(say({ planned: true, left: 800, lost: 37, bearing: 90 }), { far: '35 m', then: 'back to your route', sign: 'lost' });
  assert.equal(say({ planned: true, waiting: true })?.then, 'Waiting for GPS…');
  assert.deepEqual([say({ planned: false }), say(undefined)], [null, null]);
  assert.deepEqual([1, 97, 994, 996].map(distance), ['5 m', '100 m', '990 m', '1.0 km']);
});

test('the arrow takes the short way round', () => {
  assert.deepEqual([shortWay(350, 10), shortWay(10, 350), shortWay(730, 0), shortWay(-20, 90)], [370, -10, 720, 90]);
});

test('one tap before every turn, and one when the route is left', () => {
  const tap = tapper();
  const turn = (metres: number) => tap({ planned: true, turn: [metres, 'left'] });
  assert.deepEqual([80, 40, 29, 33, 20, 4].map(turn), [null, null, 'turn', null, null, null]);
  assert.deepEqual([120, 28].map(turn), [null, 'turn'], 'the next one');
  assert.deepEqual([tap({ planned: true, lost: 40 }), tap({ planned: true, lost: 45 }), turn(100), turn(25)], ['lost', null, null, 'turn']);
});
