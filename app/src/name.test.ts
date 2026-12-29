import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('the app keeps its name for the phones: with another one it would be a second app, without the data of the first', () => {
  const { ios, android } = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')).expo;
  assert.deepEqual([ios.bundleIdentifier, android.package], ['com.stickyshoes.watch', 'com.stickyshoes.app']);
  assert.equal(Number(ios.buildNumber), android.versionCode);
});
