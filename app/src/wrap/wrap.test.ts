import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { lastDays } from '../calc.ts';
import { long, million, short, toldOf, type Told } from './facts.ts';
import { lapsAt, LAPS, ownTime, pace, pictureAt, secondsOf } from './time.ts';

const goals = { move: 300, exercise: 30, stand: 12, steps: 8000 };
/** Everything here is invented */
const make = (days: string[], more = {}): any => ({
  today: '2031-12-31',
  days: Object.fromEntries(days.map((day, index) => [day, { steps: 10_000 + index, calories: 400, distance: 8000, exercise: 40, stand: 12, heart: 70, goals, full: true }])),
  sleep: [], water: [], food: [], activity: [], lifts: [], settings: { goals: { normal: goals, gym: goals }, gymDays: [], bottle: 500 }, setUp: 'no', ...more,
});
const workout = (day: string, type: string, seconds: number) => ({ day, time: 0, type, minutes: Math.round(seconds / 60), seconds, km: 5, calories: 300 });
const night = (day: string, asleep: number) => ({ day, start: 0, end: 0, asleep, deep: 0, light: asleep, rem: 0, awake: 0 });

test('every picture of a figure comes exactly once, at 60 and at 120 pictures a second', () => {
  for (const rate of [60, 120]) {
    const seen: number[] = [];
    for (let frame = 0; frame < 7 * rate; frame++) seen.push(pictureAt(frame / rate));
    for (let index = 1; index < seen.length; index++) assert.ok(seen[index] - seen[index - 1] <= 1 && seen[index] >= seen[index - 1], `left out at ${index / rate} s`);
    assert.equal(new Set(seen).size, 420);
  }
  // Also when the time is added up from the display, as on the phone
  let t = 0;
  let last = -1;
  for (let frame = 0; frame < 420; frame++, t += 1 / 60) {
    assert.equal(pictureAt(t) - last, 1);
    last = pictureAt(t);
  }
});

test('nobody stands still or changes speed in one step', () => {
  for (const name of ['walk', 'steps', 'water', 'heart'] as const) {
    const speed = Array.from({ length: 410 }, (_, index) => (ownTime(name, 0.12 + (index + 1) / 60) - ownTime(name, 0.12 + index / 60)) * 60);
    assert.ok(Math.min(...speed) > 0.01, `${name} stops`);
    for (let index = 1; index < speed.length; index++) assert.ok(Math.abs(speed[index] - speed[index - 1]) < 0.03, `${name} jumps at ${index / 60} s`);
  }
  assert.ok(pace('walk', 7) > 1);
  assert.deepEqual([0, 1, 2].map((ring) => Math.round(lapsAt(ring, 7) * 100) / 100), [LAPS, LAPS, LAPS]);
});

test('only what there is gets a slide', () => {
  const few = toldOf(make(['2031-12-30', '2031-12-31']), 2031);
  assert.deepEqual(few.map(({ slide }) => slide), ['open', 'steps', 'heart', 'finish']);
  const all = toldOf(make(lastDays('2031-12-31', 12), {
    activity: [workout('2031-12-25', 'mountain_hike', 11_051), workout('2031-12-22', 'strength', 3600), workout('2031-12-24', 'strength', 3000), workout('2031-12-29', 'strength', 3300)],
    sleep: [night('2031-12-26', 541), night('2031-12-28', 400)],
    water: [{ day: '2031-12-25', time: 0, ml: 2000 }, { day: '2031-12-26', time: 0, ml: 1500 }],
  }), 2031);
  assert.deepEqual(all.map(({ slide }) => slide), ['open', 'walk', 'sleep', 'steps', 'heart', 'gym', 'water', 'finish']);
  const of = <S extends Told['slide']>(slide: S) => all.find((one) => one.slide === slide) as Extract<Told, { slide: S }>;
  assert.deepEqual([of('walk').small, of('walk').time, of('walk').timeLine, of('walk').stepsLine], ['25 december', '3:04', 'hours on the mountain', 'steps on that day']);
  assert.deepEqual([of('sleep').small, of('sleep').minutes], ['the night after', 541]);
  assert.deepEqual([of('steps').small, of('steps').km, of('steps').kmLine, of('steps').seal], ['since 20 december', '96.0 km', 'that is 2.3 marathons', '2.3 marathons • 96 kilometres • ']);
  assert.deepEqual([of('gym').small, of('gym').time, of('gym').count], ['three times', '2 h 45', '3']);
  assert.deepEqual([of('water').small, of('water').litres], ['7 bottles in 2 days', 3.5]);
  assert.equal(of('open').line, 'this was december.');
});

test('large numbers are said shortly', () => {
  assert.deepEqual([short(54_270), short(99_999), short(9120)], ['54.3k', '100.0k', '9,120']);
  assert.deepEqual([million(2_340_000), million(640_400), long(135), long(59), long(119.7)], ['2.3 million', '640,000', '2 h 15', '59 min', '2 h 0']);
});

test('every slide can be drawn, on every phone', async () => {
  const load = createRequire(import.meta.url);
  const kit = await load('canvaskit-wasm/bin/full/canvaskit.js')({ locateFile: (file: string) => load.resolve(`canvaskit-wasm/bin/full/${file}`) });
  (globalThis as { CanvasKit?: unknown }).CanvasKit = kit;
  const skia = load('@shopify/react-native-skia/lib/commonjs/skia/web/index.js').JsiSkApi(kit);
  const { CUT, drawWrap, paperOf } = await import('./draw.ts');
  const read = (file: string) => skia.Data.fromBytes(new Uint8Array(readFileSync(new URL(`../../assets/${file}`, import.meta.url))));
  const face = (file: string) => skia.Typeface.MakeFreeTypeFaceFromData(read(`fonts/${file}`));
  const tools = { skia, faces: { peace: face('PeaceSans.otf'), sans: face('OpenSauceOne-SemiBold.ttf'), thin: face('OpenSauceOne-Regular.ttf') }, cut: skia.RuntimeEffect.Make(CUT), icon: skia.Image.MakeImageFromEncoded(read('icon.png')) };
  assert.ok(tools.cut, 'the figures cannot be cut out');
  const told = toldOf(make(lastDays('2031-12-31', 12), {
    activity: [workout('2031-12-25', 'mountain_hike', 11_051), workout('2031-12-22', 'strength', 3600)], sleep: [night('2031-12-26', 541)], water: [{ day: '2031-12-25', time: 0, ml: 2000 }],
  }), 2031);
  const image = skia.Surface.Make(64, 48).makeImageSnapshot();
  tools.icon = image;
  const cut = { image, width: image.width(), height: image.height() };
  for (const [width, height, home] of [[402, 874, 34], [375, 667, 0]]) {
    const paper = paperOf(width, height, home);
    assert.ok(Math.abs(paper.top + 640 + paper.below - paper.height) < 0.01);
    const surface = skia.Surface.Make(width, height);
    const canvas = surface.getCanvas();
    for (let index = 0; index < told.length; index++) {
      for (const t of [0, 0.3, 2.6, 4.2, secondsOf(told[index].slide) - 0.01]) {
        canvas.save();
        canvas.scale(paper.scale, paper.scale);
        drawWrap(tools, canvas, told, index, t, cut, cut, paper);
        canvas.restore();
      }
      // Down to the last line of the screen
      const [r, g, b] = surface.makeImageSnapshot().readPixels(width - 2, height - 2, { width: 1, height: 1, colorType: 4, alphaType: 3 }) as Uint8Array;
      assert.ok(r + g + b > 30, `${told[index].slide} is black at the bottom of ${width} × ${height}`);
    }
  }
});
