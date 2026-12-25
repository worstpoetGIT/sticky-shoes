import assert from 'node:assert/strict';
import test from 'node:test';
import { areaOf, around, edges, forWatch, holds, mapId, pieces, zoomFor } from './area.ts';

test('the area lies around the whole route', () => {
  const [west, south, east, north] = areaOf([[53, -6.1], [53.05, -6.2]]);
  assert.ok(west < -6.2 && south < 53 && east > -6.1 && north > 53.05);
  assert.ok(Math.abs((53 - south) * 111_320 - 700) < 10);
  assert.ok(Math.abs((-6.2 - west) * 111_320 * Math.cos((53 * Math.PI) / 180) + 700) < 1500);
});

test('a walk is saved in full, a very long ride coarser', () => {
  assert.equal(pieces([-180, -85, 179.99, 85], 1), 4);
  assert.equal(zoomFor(areaOf([[53, -6.1], [53.05, -6.2]])).maxZoom, 14);
  const { minZoom, maxZoom } = zoomFor(areaOf([[52, -9.5], [53.3, -6.2]]));
  assert.ok(maxZoom >= 10 && maxZoom < 14 && minZoom === 9, String(maxZoom));
});

test('a city anywhere fits in full, and it is known what lies in it', () => {
  for (const [lat, lon] of [[53.35, -6.26], [17.39, 78.49], [-33.87, 151.21], [0, 0], [64.15, -21.94]]) {
    const area = around(lat, lon, 15);
    assert.ok(holds(area, [[lon, lat]]) && !holds(area, [[lon, lat + 0.2]]) && !holds(area, []));
    assert.equal(zoomFor(area, true).maxZoom, 14, `${lat}`);
  }
});

test('the pieces and the number of a map for the watch', () => {
  const area = around(53.345, -6.26, 10);
  const { west, north, east, south } = edges(area);
  assert.deepEqual([forWatch(area), forWatch(around(53.345, -6.26, 28))], [area, around(53.345, -6.26, 15)]);
  assert.deepEqual([west, east - west + 1 > 12, south - north + 1 > 12], [7900, true, true]);
  assert.equal((east - west + 1) * (south - north + 1), pieces(area, 14));
  const [one, other] = [area, around(53.345, -6.27, 10)].map((all) => BigInt(mapId(all.join())));
  assert.ok(one !== other && one >= 1n << 60n && one < 1n << 63n && mapId(area.join()) === String(one));
});
