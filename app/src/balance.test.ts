import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { balanceIn, placeOf, READER } from './balance.ts';

test('the balance is read as Google writes it, and nothing else is taken for it', () => {
  for (const [text, dollars] of [['$4.31\nAuto-reload off', 4.31], ['US$1,204.50', 1204.5], ['$12', 12], ['-$0.02 due', -0.02], ['$-0.02', -0.02], ['$0.00', 0]] as const) assert.equal(balanceIn(text), dollars, text);
  for (const text of ['', 'Loading', '€4.31', '4,31 €', 'CA$4.31', 'Auto-reload $10.00', '$4,31', '$4.315']) assert.equal(balanceIn(text), null, text);
});

test('it knows where Google asks who somebody is', () => {
  assert.equal(placeOf('https://aistudio.google.com/billing?project=x'), 'billing');
  assert.equal(placeOf('https://aistudio.google.com/u/1/billing'), 'billing');
  assert.equal(placeOf('https://accounts.google.com/v3/signin/identifier?continue=https://aistudio.google.com/billing'), 'sign-in');
  for (const url of ['https://aistudio.google.com/welcome', 'https://aistudio.google.com.bad.example/billing', 'http://aistudio.google.com/billing', 'about:blank']) assert.equal(placeOf(url), 'elsewhere', url);
});

function play(hostname: string, pathname: string, pages: string[]) {
  const said: string[] = [];
  let tick: (() => void) | null = null;
  const window = { ReactNativeWebView: { postMessage: (text: string) => said.push(text) } };
  const document = { body: { innerText: '' } };
  runInNewContext(READER, { window, document, location: { protocol: 'https:', hostname, pathname }, setInterval: (go: () => void) => (tick = go) });
  for (const page of pages) {
    document.body.innerText = page;
    (tick as (() => void) | null)?.();
  }
  return said;
}

test('the reader waits for a number that stays, and says nothing but that', () => {
  const full = 'Billing\nJane Doe, account 0000-11\nAvailable credits\n$4.31\nAuto-reload off';
  const said = play('aistudio.google.com', '/billing', ['Billing', 'Available credits\n$0.00', full, full, full, full, full]);
  assert.equal(said.length, 1);
  assert.equal(balanceIn(said[0]), 4.31);
  assert.ok(!said[0].includes('Jane'));
  assert.deepEqual(play('accounts.google.com', '/billing', [full, full, full, full]), [], 'never where somebody signs in');
  assert.deepEqual(play('aistudio.google.com', '/chat', [full, full, full, full]), []);
});
