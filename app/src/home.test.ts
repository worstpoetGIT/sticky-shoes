import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const read = (name: string) => readFileSync(join(import.meta.dirname, name), 'utf8');
test('the rings are always on top of Today, and no card to edit', () => {
  const cards = read('cards.tsx');
  assert.match(cards, /homeOf = \(data: Data\) => \['rings', \.\.\.cardsOf\(data, 'today'\)\]/);
  assert.match(cards, /const not = \['rings',/);
  assert.match(read('pages/Today.tsx'), /<Cards order=\{homeOf\(data\)\}/);
  assert.match(read('pages/Arrange.tsx'), /cardsOf\(data, list\)/);
});
