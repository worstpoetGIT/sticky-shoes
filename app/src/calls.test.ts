import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { test } from 'node:test';

// On the side of the screen, calling a function that is no worklet ends the whole app, and nothing says so before: not the types, not a
// browser. So every file is compiled as for the phone, and every call of every worklet is followed to the function behind it.
const here = import.meta.dirname;
const need = createRequire(join(here, '../package.json'));
const babel = need('@babel/core');
const preset = need(createRequire(need.resolve('expo/package.json')).resolve('babel-preset-expo'));

const compiled = new Map<string, any>();
function tree(file: string) {
  if (!compiled.has(file)) {
    compiled.set(file, babel.transformSync(readFileSync(file, 'utf8'), {
      filename: file, babelrc: false, configFile: false, code: false, ast: true, presets: [[preset]],
      caller: { name: 'metro', bundler: 'metro', platform: 'ios', isDev: false, engine: 'hermes', supportsStaticESM: false },
    }).ast);
  }
  return compiled.get(file);
}
const isFunction = (node: any) => /^(Arrow)?Function(Expression|Declaration)$/.test(node?.type ?? '');
const factory = (node: any) => node?.type === 'CallExpression' && /Factory$/.test(node.callee.id?.name ?? '');
const fileOf = (from: string, name: string) => ['', '.ts', '.tsx', '.ios.tsx', '.ios.ts'].map((end) => resolve(dirname(from), name + end)).find((path) => existsSync(path) && statSync(path).isFile());

/** What another file gives away under this name: 'plain' is a function that the side of the screen must not call */
function given(file: string, name: string): 'plain' | 'fine' {
  let found: 'plain' | 'fine' = 'fine';
  babel.traverse(tree(file), {
    AssignmentExpression(path: any) {
      const { left, right } = path.node;
      if (left.type === 'MemberExpression' && left.object.name === 'exports' && left.property.name === name) {
        const value = right.type === 'Identifier' ? path.scope.getBinding(right.name)?.path.node : right;
        if (isFunction(value) || isFunction(value?.init)) found = 'plain';
      }
    },
  });
  return found;
}

function wrong(file: string) {
  const bad: string[] = [];
  const texts = new Map<string, string>();
  babel.traverse(tree(file), {
    VariableDeclarator({ node }: any) {
      const code = /_init_data$/.test(node.id.name ?? '') && node.init?.properties?.find((one: any) => one.key.name === 'code');
      if (code) texts.set(node.id.name, code.value.value);
    },
  });
  babel.traverse(tree(file), {
    CallExpression(path: any) {
      if (!factory(path.node)) return;
      const names = path.node.callee.params[0]?.elements ?? path.node.callee.params[0]?.properties ?? [];
      const values = path.node.arguments[0]?.elements ?? path.node.arguments[0]?.properties ?? [];
      const init = values.map((value: any) => value.value ?? value).find((value: any) => /_init_data$/.test(value?.name ?? ''));
      const text = texts.get(init?.name) ?? '';
      assert.notEqual(text, '', `a worklet in ${file} cannot be read`);
      names.forEach((each: any, at: number) => {
        const name = (each.value ?? each).name;
        if (!new RegExp(`(?<![.\\w$])${name.replaceAll('$', '\\$')}\\(`).test(text)) return;
        const value = values[at].value ?? values[at];
        if (value.type === 'Identifier') {
          const node = path.scope.getBinding(value.name)?.path.node;
          if (isFunction(node) || isFunction(node?.init)) bad.push(name);
        } else if (value.type === 'MemberExpression' && value.object.type === 'Identifier') {
          const source = path.scope.getBinding(value.object.name)?.path.node.init?.arguments?.[0]?.value;
          const other = source?.startsWith('.') && fileOf(file, source);
          if (other && given(other, value.property.name) === 'plain') bad.push(name);
        }
      });
      seen++;
    },
  });
  return bad;
}
let seen = 0;

test('the side of the screen only calls what may run there', () => {
  const files = readdirSync(here, { recursive: true, encoding: 'utf8' }).filter((name) => /\.tsx?$/.test(name) && !/\.test\.|\.android\./.test(name)).map((name) => join(here, name))
    .filter((file) => /'worklet'|react-native-reanimated|react-native-worklets|react-native-gesture-handler/.test(readFileSync(file, 'utf8')));
  const bad = files.flatMap((file) => wrong(file).map((name) => `${relative(here, file)}: ${name}`));
  assert.ok(seen > 30, `only ${seen} worklets were looked at`);
  assert.deepEqual(bad, []);
});
