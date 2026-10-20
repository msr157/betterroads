import assert from 'node:assert/strict';
import test from 'node:test';
import { parseLgdRecords } from './placesSync.js';
import { ALL_SEED_PLACES, LGD_DISTRICTS, LGD_STATES } from './lgdSeedData.js';

test('parses LGD records from data.gov.in format', () => {
  const sample = {
    records: [
      {
        district_code: '492',
        district_name: 'Pune',
        state_name: 'Maharashtra',
        kind: 'district',
      },
      {
        DistrictCode: 524,
        DistrictName: 'Bengaluru Urban',
        StateName: 'Karnataka',
      },
    ],
  };

  const parsed = parseLgdRecords(sample);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].lgdCode, 492);
  assert.equal(parsed[0].name, 'Pune');
  assert.equal(parsed[0].stateUt, 'Maharashtra');
  assert.equal(parsed[0].kind, 'district');
  assert.equal(parsed[0].id, 'lgd-district-492');

  assert.equal(parsed[1].lgdCode, 524);
  assert.equal(parsed[1].name, 'Bengaluru Urban');
  assert.equal(parsed[1].stateUt, 'Karnataka');
});

test('ignores malformed records', () => {
  const invalid = {
    records: [
      { foo: 'bar' },
      { district_code: 'invalid', district_name: 'Bad' },
      { district_code: 100 }, // missing name
    ],
  };
  const parsed = parseLgdRecords(invalid);
  assert.equal(parsed.length, 0);
});

test('seed places cover 36 states and union territories', () => {
  assert.equal(LGD_STATES.length, 36);
  assert.ok(LGD_DISTRICTS.length >= 100);
  assert.ok(ALL_SEED_PLACES.length >= 150);
});
