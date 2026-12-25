import assert from 'node:assert/strict';
import test from 'node:test';
import { planOf, readGpx } from './own.ts';

const north = (count: number, height: (at: number) => string) =>
  Array.from({ length: count }, (_, at) => `<trkpt lon="-9.1" lat="${(52 + at * 0.0009).toFixed(4)}">${height(at)}<time>2026-01-01T10:00:00Z</time></trkpt>`).join('\n');

test('a file with a track, heights and a name', () => {
  const gpx = `<?xml version="1.0"?><gpx><metadata><name>Hill &amp; lake</name></metadata><wpt lat="1" lon="1"><name>Car park</name></wpt><trk><trkseg>${north(21, (at) => `<ele>${10 + at * 5}</ele>`)}</trkseg></trk></gpx>`;
  const plan = readGpx(gpx, 'x.gpx')!;
  assert.deepEqual([plan.to, plan.way, plan.line.length, plan.own], ['Hill & lake', 'one', 21, true]);
  assert.ok(Math.abs(plan.km - 2) < 0.02 && plan.climb! > 80 && plan.climb! <= 100, `${plan.km} ${plan.climb}`);
  assert.ok(Math.abs(plan.heights!.at(-1)![0] - plan.km * 1000) < 0.001);
});

test('a route without heights, prefixes, other quotes and points without content', () => {
  const plan = readGpx(`<gpx:gpx><gpx:rte><gpx:rtept lat='52' lon='-9'/><gpx:rtept lat='52.01' lon='-9'/><gpx:rtept lat='52.0001' lon='-9'/></gpx:rte></gpx:gpx>`, 'Morning walk.gpx')!;
  assert.deepEqual([plan.to, plan.way, plan.climb, plan.heights, plan.line.length], ['Morning walk', 'loop', null, [], 3]);
});

test('no route in it', () => {
  for (const text of ['', '<html></html>', '<gpx><trk/></gpx>', '<gpx><trkpt lat="999" lon="1"/><trkpt lat="a" lon="1"/></gpx>', '<gpx><trkpt lat="52" lon="1"/></gpx>'])
    assert.equal(readGpx(text, 'x'), null);
  assert.equal(planOf('x', [[52, 1, null], [52, 1, null]]), null);
});

test('a very long one is thinned, and keeps its ends', () => {
  const plan = planOf('Far', Array.from({ length: 50_000 }, (_, at) => [40 + at * 0.0002, 5, null]))!;
  assert.deepEqual([plan.line.length, plan.line[0][0], plan.line.at(-1)![0].toFixed(4)], [6000, 40, '49.9998']);
});
