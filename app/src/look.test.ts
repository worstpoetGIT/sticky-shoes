import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { topOf } from './edge.ts';

test('no page shows a scroll bar', () => {
  let found = 0;
  for (const folder of ['', 'pages/'])
    for (const name of readdirSync(join(import.meta.dirname, folder)).filter((one) => one.endsWith('.tsx'))) {
      const code = readFileSync(join(import.meta.dirname, folder, name), 'utf8');
      for (const [tag] of code.matchAll(/<(?:Animated\.)?(?:ScrollView|FlatList|SectionList)\s(?:=>|[^>])*>/g)) {
        found++;
        assert.match(tag, tag.includes('horizontal') ? /showsHorizontalScrollIndicator=\{false\}/ : /showsVerticalScrollIndicator=\{false\}/, `${name}: ${tag.slice(0, 60)}`);
      }
    }
  assert.ok(found >= 4, `${found}`);
});

test('the clock and the battery of the phone are hidden from the first moment on', () => {
  const { plugins } = JSON.parse(readFileSync(join(import.meta.dirname, '../app.json'), 'utf8')).expo;
  assert.equal(plugins.find((one: unknown) => Array.isArray(one) && one[0] === 'expo-status-bar')[1].hidden, true);
  assert.match(readFileSync(join(import.meta.dirname, '../App.tsx'), 'utf8'), /<StatusBar hidden/);
});

test('nothing lies over the top of a page, and it begins right below the camera', () => {
  const page = /function Scroll\([\s\S]*?\n}\n/.exec(readFileSync(join(import.meta.dirname, 'Main.tsx'), 'utf8'))![0];
  // After the scrolling part there is nothing more
  assert.match(page, /<\/ScrollView>\s*<\/View>\s*\);\s*}\s*$/);
  // An iPhone with the island, one with a notch, one without anything
  assert.deepEqual([59, 47, 0].map(topOf), [52, 40, 12]);
});

test('the time of a scene in the wrap is never read back from its animation', () => {
  // It may still be the end of the scene before: on 30 December 2026 the show raced through ten of them in a tenth of a second
  assert.doesNotMatch(readFileSync(join(import.meta.dirname, 'pages/Wrap.tsx'), 'utf8'), /duration:[^,]*\.value/);
});

test('two cards fit next to each other on every phone, however narrow', () => {
  const code = readFileSync(join(import.meta.dirname, 'ui.tsx'), 'utf8');
  const half = Number(/HALF = \{ width: '([\d.]+)%' \}/.exec(code)![1]);
  assert.ok(half * 2 <= 98, 'there has to be a gap');
  const grid = /\n  grid: \{(.*)\}/.exec(code)![1];
  // A gap in points next to a width in percent: on a phone of 360 points it was a fifth of a point too much
  assert.doesNotMatch(grid, /\b(gap|columnGap):/);
  assert.match(grid, /justifyContent: 'space-between'/);
});
