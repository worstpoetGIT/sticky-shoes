import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const read = (name: string) => readFileSync(join(import.meta.dirname, name), 'utf8');
test('the rings are always on top of Today and About you at the end, and neither is a card to edit', () => {
  const cards = read('cards.tsx');
  assert.match(cards, /homeOf = \(data: Data\) => \['rings', \.\.\.cardsOf\(data, 'today'\), 'about'\]/);
  assert.match(cards, /const not = \['rings', 'about',/);
  // No birth year on a picture that is shared
  assert.match(cards, /id !== 'wrap' && id !== 'about'/);
  assert.match(read('pages/Today.tsx'), /<Cards order=\{homeOf\(data\)\}/);
  assert.match(read('pages/Arrange.tsx'), /cardsOf\(data, list\)/);
});
