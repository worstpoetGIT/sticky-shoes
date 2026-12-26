import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { body, HEADING, lettered, SMALLER } from './letters.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url));

test('every weight is a file of its own', () => {
  assert.deepEqual(lettered({ fontSize: 100, fontWeight: '700', color: 'red' }), { fontFamily: 'OpenSauceOne-Bold', fontSize: 100 * SMALLER, color: 'red' });
  assert.deepEqual(lettered({ fontFamily: HEADING, fontSize: 50, fontWeight: '900' }), { fontFamily: 'PeaceSans', fontSize: 50 * SMALLER });
  assert.deepEqual([body(), body('bold'), body('600')], ['OpenSauceOne-Regular', 'OpenSauceOne-Bold', 'OpenSauceOne-SemiBold']);
});

test('a text inside another one takes from it what it does not say itself', () => {
  assert.deepEqual(lettered({ color: 'red' }, true), { color: 'red' });
  assert.deepEqual(lettered({ fontWeight: '400' }, true), { fontFamily: 'OpenSauceOne-Regular' });
});

test('all letters are in our app, and the same ones in the widgets', () => {
  const app = read('../app.json').toString();
  const files = readdirSync(new URL('../assets/fonts', import.meta.url)).filter((name) => !name.endsWith('.txt'));
  for (const name of files) assert.ok(app.includes(`./assets/fonts/${name}`), name);
  for (const family of [HEADING, ...['400', '500', '600', '700', '800', '900'].map((weight) => body(weight as '400'))]) assert.ok(files.some((name) => name.startsWith(`${family}.`)), family);
  const swift = read('../targets/live/Letters.swift').toString();
  for (const [, family] of swift.matchAll(/case \w+ = "([^"]+)"/g)) {
    const name = files.find((file) => file.startsWith(`${family}.`));
    assert.ok(name && read(`../assets/fonts/${name}`).equals(read(`../targets/live/assets/${name}`)), family);
  }
});

test('no page goes around them', () => {
  const pages = readdirSync(new URL('.', import.meta.url), { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.tsx') && name !== 'Text.tsx');
  for (const name of pages) assert.doesNotMatch(read(name).toString(), /import \{[^}]*\bText(Input)?\b[^}]*\} from 'react-native';/, name);
});
