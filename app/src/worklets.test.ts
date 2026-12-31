// On a phone the sums that move something run on the thread of the screen, and are packed for that when the app is built: each one takes
// along what it uses, at the moment it is written down. One that uses another from further below finds nothing there.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { test } from 'node:test';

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

test('nothing that moves uses something that is not there yet, itself neither', () => {
  const self = "export const F = () => { const g = (n) => { 'worklet'; if (n) h(() => g(n - 1)); }; g(3); };";
  const below = "export const f = () => { 'worklet'; return g(); }; const g = () => { 'worklet'; return 1; };";
  const good = "const g = () => { 'worklet'; return 1; }; export const f = () => { 'worklet'; return g(); };";
  assert.deepEqual([self, below, good].map((code) => tooEarly(code, join(here, 'x.tsx'))), [['g'], ['g'], []]);
  const files = ['', 'pages/', 'wrap/'].flatMap((folder) => readdirSync(join(here, folder)).filter((name) => /\.tsx?$/.test(name) && !name.includes('.test.')).map((name) => folder + name));
  const moving = files.filter((name) => /'worklet'|react-native-(reanimated|worklets|skia|gesture-handler)/.test(readFileSync(join(here, name), 'utf8')));
  assert.ok(moving.includes('Route.tsx') && moving.includes('wrap/Show.tsx') && moving.length > 6, `${moving}`);
  for (const name of moving) assert.deepEqual(tooEarly(readFileSync(join(here, name), 'utf8'), join(here, name)), [], name);
});
