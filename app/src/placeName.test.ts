import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shortName, shortOf } from './placeName.ts';

test('a place is a town, or a part of Dublin', () => {
  assert.equal(shortName({ postalCode: 'D02 X000', city: 'Dublin', district: 'Example' }), 'Dublin 2');
  assert.equal(shortName({ postalCode: 'D06 X000', city: 'Dublin' }), 'Dublin 6');
  assert.equal(shortName({ postalCode: 'D6W X000', city: 'Dublin' }), 'Dublin 6W');
  assert.equal(shortName({ postalCode: 'A96 X000', city: 'Dún Laoghaire', district: 'Glasthule' }), 'Dún Laoghaire');
  assert.equal(shortName({ postalCode: null, city: 'Dublin', district: 'Howth' }), 'Howth');
  assert.equal(shortName({ postalCode: '500001', city: 'Hyderabad', district: 'Abids' }), 'Hyderabad');
  assert.equal(shortName({ city: null, region: 'Kerry' }), 'Kerry');
  assert.equal(shortName({}), null);
});

test('and never a whole address, also when only a search is there', () => {
  assert.equal(shortOf({ name: '12 Example Road', area: 'Dublin, D02 X000' }), 'Dublin 2');
  assert.equal(shortOf({ name: '3 Sample Terrace, Dún Laoghaire', area: 'Dún Laoghaire, A96 X000' }), 'Dún Laoghaire');
  assert.equal(shortOf({ name: '7 Test Lane, Bray', area: '' }), 'Bray');
  assert.equal(shortOf({ name: 'Galway', area: '' }), 'Galway');
});
