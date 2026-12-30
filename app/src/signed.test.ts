import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { LINES } from './signed.ts';

test('only small letters, and no signs that make a block', () => {
  for (const line of LINES) assert.match(line, /^[a-z ]+$/);
});

test('nothing is shared without it', () => {
  const pages = join(import.meta.dirname, 'pages');
  const sharing = readdirSync(pages).filter((name) => /sharePicture\(|handOver\(/.test(readFileSync(join(pages, name), 'utf8')));
  assert.deepEqual(sharing, ['Photo.tsx', 'Recorder.tsx', 'Wrap.tsx']);
  for (const name of ['Photo.tsx', 'Recorder.tsx']) assert.match(readFileSync(join(pages, name), 'utf8'), /<Signed|<Ending/, name);
  // The wrap draws it by itself, at the bottom of every slide
  const drawn = readFileSync(join(import.meta.dirname, 'wrap', 'draw.ts'), 'utf8');
  for (const index of LINES.keys()) assert.ok(drawn.includes(`LINES[${index}]`));
  assert.match(drawn, /\n      signed\(one\.slide\);/);
});
