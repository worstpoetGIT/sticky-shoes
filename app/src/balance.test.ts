import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { amountIn, placeOf, READER } from './balance.ts';

test('the amount is taken as Google writes it, and nothing else is taken for one', () => {
  for (const [text, amount] of [['€4.31', '€4.31'], ['4,31 €', '4,31 €'], ['$1,204.50', '$1,204.50'], ['US$12', 'US$12'], ['-€0.02', '-€0.02'], [' €10.00\nView credit summary', '€10.00']] as const) assert.equal(amountIn(text), amount, text);
  for (const text of ['', 'Loading', 'Auto-reload €10.00', '€', '12 projects']) assert.equal(amountIn(text), null, text);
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

test('the reader waits for an amount that stays, and says nothing but that', () => {
  const full = 'Gemini API Billing\nJane Doe\nID: 0000-11 · €0 eligible GCP credits\n€99.50 Billing Account Tier Cap\nPayments\nCredit balance\n\n€4.31\nView credit summary\nPrepay\n€8.00 added on Dec 1, 2031';
  const later = full.replace('4.31', '4.29');
  const said = play('aistudio.google.com', '/billing', ['Billing', 'Credit balance\nLoading', 'Credit balance\n€0.00', full, full, full, full, full, later, later, later, later]);
  assert.deepEqual(said, ['€4.31', '€4.29']);
  assert.deepEqual(said.map(amountIn), said);
  assert.deepEqual(play('aistudio.google.com', '/billing', Array(4).fill('Your Prepay credit balance is used first.\nCredit balance\n$12.00')), ['$12.00']);
  assert.deepEqual(play('accounts.google.com', '/billing', [full, full, full, full]), [], 'never where somebody signs in');
  assert.deepEqual(play('aistudio.google.com', '/chat', [full, full, full, full]), []);
});
