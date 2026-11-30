import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyDraft, facebookLink, mapLink, parseCoordinates, parseDraft } from './listing';
import { budgetLabel, matchesBudget, parseBudget } from './budget';
import { inMapBounds, mapBounds } from './map-pins';
import { mapStartMode } from './map-start';

test('Facebook links are optional and point to a Facebook page or profile', () => {
  assert.equal(facebookLink(''), null);
  assert.equal(facebookLink(' facebook.com/house.page '), 'https://www.facebook.com/house.page');
  assert.equal(facebookLink('http://m.facebook.com/profile.php?id=123'), 'https://www.facebook.com/profile.php?id=123');
  for (const link of ['javascript:alert(1)', 'facebook.com.evil.test/page', 'https://facebook.com@evil.test/page',
    'https://user@facebook.com/page', 'https://facebook.com', 'https://facebook.com/l.php?u=https://example.com']) {
    assert.equal(facebookLink(link), null, link);
  }
});

test('coordinates accept zero and reject missing or invalid coordinates', () => {
  assert.deepEqual(parseCoordinates('0', '0'), { latitude: 0, longitude: 0 });
  assert.equal(parseCoordinates('91', '120'), null);
  assert.equal(parseCoordinates('10', '181'), null);
  assert.equal(parseCoordinates('', '120'), null);
  assert.equal(parseCoordinates('0x1', '120'), null);
  assert.match(mapLink(0, 12), /query=0%2C12$/);
});

test('draft validation preserves optional contacts and normalizes a page link', () => {
  const draft = { ...emptyDraft, title: ' Room ', address: ' 12 Main Street ', latitude: '14', longitude: '121' };
  assert.equal(parseDraft(draft).facebook_url, '');
  assert.equal(parseDraft({ ...draft, facebook_url: 'facebook.com/house' }).facebook_url, 'https://www.facebook.com/house');
  assert.throws(() => parseDraft({ ...draft, facebook_url: 'https://example.com' }), /Facebook/);
});

test('custom budget boundaries are inclusive and allow either side to be open', () => {
  const range = parseBudget('6,000', '8,000');
  assert.equal(budgetLabel(range), '₱6,000–₱8,000');
  assert.deepEqual([5999, 6000, 8000, 8001, null].filter((rent) => matchesBudget(rent, range)), [6000, 8000]);
  assert.equal(matchesBudget(9500, parseBudget('8000', '')), true);
  assert.equal(matchesBudget(4000, parseBudget('', '6000')), true);
  assert.equal(matchesBudget(null, parseBudget('', '')), true);
  assert.equal(matchesBudget(null, parseBudget('', '6000')), false);
});

test('custom budget rejects invalid or reversed amounts', () => {
  assert.throws(() => parseBudget('8000', '6000'), /Maximum/);
  for (const amount of ['-1', '1.50', '1e4', '12,34', '9007199254740992']) {
    assert.throws(() => parseBudget(amount, ''), /whole peso/);
  }
});

test('map bounds normalize wrapped views and accept a full world view', () => {
  const wrapped = mapBounds(-5, 5, 170, 190);
  assert.equal(wrapped.east, -170);
  assert.equal(inMapBounds({ latitude: 0, longitude: 179 }, wrapped), true);
  assert.equal(inMapBounds({ latitude: 0, longitude: -179 }, wrapped), true);
  assert.equal(inMapBounds({ latitude: 0, longitude: 121 }, wrapped), false);
  assert.deepEqual(mapBounds(-100, 100, -250, 250), { south: -90, north: 90, west: -180, east: 180 });
});

test('Maps honors existing location access after reopening, including the old prompt preference', () => {
  assert.equal(mapStartMode('seen', true), 'nearby');
  assert.equal(mapStartMode('nearby', true), 'nearby');
  assert.equal(mapStartMode(null, true), 'nearby');
  assert.equal(mapStartMode('nearby', false), 'browse');
  assert.equal(mapStartMode('browse', true), 'browse');
  assert.equal(mapStartMode(null, false), 'choice');
});
