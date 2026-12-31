import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { isRound, turned } from './round.ts';

test('the other way round, with its hills', () => {
  const line: [number, number][] = [[53, -6], [53.01, -6], [53.01, -6.01], [53, -6]];
  assert.deepEqual([isRound(line), isRound(line.slice(0, 3))], [true, false]);
  const other = turned({ line, km: 4, heights: [[0, 10], [3, 50], [4, 10]] });
  assert.deepEqual([other.line[1], other.heights], [[53.01, -6.01], [[0, 10], [1, 50], [4, 10]]]);
});

test('the weather is at the top of the pages and nowhere else', () => {
  const pages = readdirSync(join(import.meta.dirname, 'pages'));
  const said = pages.filter((name) => /weather|forecast|temperature/i.test(readFileSync(join(import.meta.dirname, 'pages', name), 'utf8').replaceAll(/weight forecast|ForecastCard|forecastOf|\bforecast\b(?=[?.,: }]|'|$)/gim, '')));
  assert.deepEqual(said, ['Weather.tsx']);
});
