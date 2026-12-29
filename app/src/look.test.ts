import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

test('no page shows a scroll bar', () => {
  let found = 0;
  for (const folder of ['', 'pages/', 'air/'])
    for (const name of readdirSync(join(import.meta.dirname, folder)).filter((one) => one.endsWith('.tsx'))) {
      const code = readFileSync(join(import.meta.dirname, folder, name), 'utf8');
      for (const [tag] of code.matchAll(/<(?:Animated\.)?(?:ScrollView|FlatList|SectionList)\s(?:=>|[^>])*>/g)) {
        found++;
        assert.match(tag, tag.includes('horizontal') ? /showsHorizontalScrollIndicator=\{false\}/ : /showsVerticalScrollIndicator=\{false\}/, `${name}: ${tag.slice(0, 60)}`);
      }
    }
  assert.ok(found >= 6);
});

test('the clock and the battery of the phone are hidden from the first moment on', () => {
  const { plugins } = JSON.parse(readFileSync(join(import.meta.dirname, '../app.json'), 'utf8')).expo;
  assert.equal(plugins.find((one: unknown) => Array.isArray(one) && one[0] === 'expo-status-bar')[1].hidden, true);
  assert.match(readFileSync(join(import.meta.dirname, '../App.tsx'), 'utf8'), /<StatusBar hidden/);
});
