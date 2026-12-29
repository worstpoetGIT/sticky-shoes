// On a phone the sums that move something run on the thread of the screen, and are packed for that when the app is built: each one takes
// along what it uses, at the moment it is written down. One that uses another from further below finds nothing there.
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const here = import.meta.dirname;

const { transformSync, parseSync, traverse } = require('@babel/core');
const asOnPhone = (code: string, filename: string): string =>
  transformSync(code, {
    filename, configFile: false, babelrc: false,
    presets: [[require.resolve('@babel/preset-typescript'), { allowImportingTsExtensions: true }]], plugins: [require.resolve('react-native-worklets/plugin')],
    parserOpts: { plugins: ['jsx'] },
  }).code;

/** What such a function takes along before it is there: itself, or something from further below in the same place */
function tooEarly(code: string, filename: string): string[] {
  const packed = asOnPhone(code, filename);
  const bad: string[] = [];
  traverse(parseSync(packed, { configFile: false, babelrc: false, parserOpts: { plugins: ['jsx'] } }), {
    CallExpression(path: any) {
      const { callee, arguments: [taken] } = path.node;
      if (callee.type !== 'FunctionExpression' || !callee.id?.name.endsWith('Factory') || taken?.type !== 'ArrayExpression') return;
      for (const { type, name } of taken.elements) {
        const found = type === 'Identifier' && path.scope.getBinding(name);
        if (!found || !['const', 'let'].includes(found.kind)) continue;
        if (found.path.getFunctionParent() === path.getFunctionParent() && path.node.start < found.path.node.end) bad.push(name);
      }
    },
  });
  return bad;
}

/** A file as the phone gets it, with everything it needs from next to it */
async function packed(name: string, others: string[]) {
  const folder = mkdtempSync(join(tmpdir(), 'packed-'));
  try {
    for (const one of [name, ...others]) {
      const code = asOnPhone(readFileSync(join(here, `${one}.ts`), 'utf8'), join(here, `${one}.ts`));
      writeFileSync(join(folder, `${one}.mjs`), code.replace(/from (['"])\.\/(\w+)\.ts\1/g, "from './$2.mjs'"));
    }
    return await import(pathToFileURL(join(folder, `${name}.mjs`)).href);
  } finally {
    rmSync(folder, { recursive: true });
  }
}

test('the opening moves on a phone as it does here', async () => {
  const [phone, own] = [await packed('walk', ['walkPieces']), await import('./walk.ts')];
  for (let t = own.START; t <= own.DONE; t += 97) {
    assert.deepEqual(phone.filmAt(t), own.filmAt(t));
    assert.deepEqual([phone.cameraAt(t), phone.diveAt(t), phone.letterAt(t, 3)], [own.cameraAt(t), own.diveAt(t), own.letterAt(t, 3)]);
  }
});

test('nothing that moves uses something that is not there yet, itself neither', () => {
  const self = "export const F = () => { const g = (n) => { 'worklet'; if (n) h(() => g(n - 1)); }; g(3); };";
  const below = "export const f = () => { 'worklet'; return g(); }; const g = () => { 'worklet'; return 1; };";
  const good = "const g = () => { 'worklet'; return 1; }; export const f = () => { 'worklet'; return g(); };";
  assert.deepEqual([self, below, good].map((code) => tooEarly(code, join(here, 'x.tsx'))), [['g'], ['g'], []]);
  const files = ['', 'pages/', 'air/'].flatMap((folder) => readdirSync(join(here, folder)).filter((name) => /\.tsx?$/.test(name) && !name.includes('.test.')).map((name) => folder + name));
  const moving = files.filter((name) => /'worklet'|react-native-(reanimated|worklets|skia|gesture-handler)/.test(readFileSync(join(here, name), 'utf8')));
  assert.ok(moving.includes('Opening.tsx') && moving.length > 8, `${moving}`);
  for (const name of moving) assert.deepEqual(tooEarly(readFileSync(join(here, name), 'utf8'), join(here, name)), [], name);
});
