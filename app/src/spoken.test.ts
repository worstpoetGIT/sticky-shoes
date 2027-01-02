import assert from 'node:assert/strict';
import { test } from 'node:test';
import { heldBy, wordsIn } from './spoken.ts';

const PICTURE = '\uFFFC';

test('the microphone alone writes nothing', () => {
  assert.equal(wordsIn(PICTURE), '');
  assert.equal(wordsIn(`2 eggs ${PICTURE}`), '2 eggs ');
  assert.equal(wordsIn('2 eggs, crème brûlée 🍮\nand tea'), '2 eggs, crème brûlée 🍮\nand tea');
});

test('listening goes on while nothing else changes the words', () => {
  assert.equal(heldBy(PICTURE, ''), PICTURE);
  assert.equal(heldBy(`2 eggs${PICTURE}`, '2 eggs'), `2 eggs${PICTURE}`);
  // Saved or taken from another day: then that counts
  assert.equal(heldBy(`2 eggs${PICTURE}`, ''), '');
  assert.equal(heldBy('2 eggs', 'Rice'), 'Rice');
});
