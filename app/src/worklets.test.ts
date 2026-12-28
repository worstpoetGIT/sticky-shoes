// On a phone the sums that move something run on the thread of the screen, and are packed for that when the app is built: each one takes
// along what it uses, at the moment it is written down. One that uses another from further below finds nothing there.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const here = import.meta.dirname;

/** A file as the phone gets it, with everything it needs from next to it */
async function packed(name: string, others: string[]) {
  const folder = mkdtempSync(join(tmpdir(), 'packed-'));
  try {
    for (const one of [name, ...others]) {
      const { code } = require('@babel/core').transformSync(readFileSync(join(here, `${one}.ts`), 'utf8'), {
        filename: join(here, `${one}.ts`), configFile: false, babelrc: false,
        presets: [[require.resolve('@babel/preset-typescript'), { allowImportingTsExtensions: true }]], plugins: [require.resolve('react-native-worklets/plugin')],
      });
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
