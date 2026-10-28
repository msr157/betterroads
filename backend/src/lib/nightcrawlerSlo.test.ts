import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultNightcrawlerSlo, parseSloHours } from './nightcrawlerSlo.js';

test('default Nightcrawler SLOs match ops contract', () => {
  const slo = defaultNightcrawlerSlo();
  assert.equal(slo.mapFreshnessSlaHours, 36);
  assert.equal(slo.nightcrawlerMaxAgeHours, 30);
  assert.equal(slo.nightcrawlerStuckHours, 2);
  assert.equal(slo.referenceSyncMaxAgeHours, 168);
});

test('parseSloHours accepts numbers, numeric strings, and {hours}', () => {
  assert.equal(parseSloHours(48, 36), 48);
  assert.equal(parseSloHours('24', 36), 24);
  assert.equal(parseSloHours({ hours: 12 }, 36), 12);
  assert.equal(parseSloHours('nope', 36), 36);
});
