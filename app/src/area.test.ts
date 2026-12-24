import assert from 'node:assert/strict';
import test from 'node:test';
import { areaOf, pieces, zoomFor } from './area.ts';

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
