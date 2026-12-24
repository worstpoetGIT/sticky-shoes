import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countryOf } from './country.ts';

test('the country of a language, and its part of the world', () => {
  assert.deepEqual(['en-IE', 'en-IN', 'zh-Hans-CN', 'ru-RU'].map(countryOf), [
    { country: 'IE', site: 7 }, { country: 'IN', site: 5 }, { country: 'CN', site: 1 }, { country: 'RU', site: 8 },
  ]);
  assert.deepEqual(['en', '', 'zh-Hans'].map(countryOf), [null, null, null]);
});
