import assert from 'node:assert/strict';
import test from 'node:test';
import { parseDistrictWorks } from './districtWorksSync.js';
import { parseFieldUnitsFromText } from './fieldUnitsSync.js';
import { BASELINE_DISTRICT_WORKS } from './districtWorksData.js';
import { BASELINE_FIELD_UNITS } from './fieldUnitsData.js';

test('parses PMGSY CSV district works rows', () => {
  const csv = `State,District,Scheme,RoadCount,LengthKm,Expenditure,LgdCode
Maharashtra,Pune,PMGSY-III,140,780.5,42000,492
Karnataka,Bengaluru Rural,PMGSY-III,60,300,18000,523`;

  const parsed = parseDistrictWorks(csv);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].stateUt, 'Maharashtra');
  assert.equal(parsed[0].districtName, 'Pune');
  assert.equal(parsed[0].scheme, 'PMGSY-III');
  assert.equal(parsed[0].roadCount, 140);
  assert.equal(parsed[0].lengthKm, 780.5);
  assert.equal(parsed[0].expenditure, 42000);
  assert.equal(parsed[0].districtLgdCode, 492);

  assert.equal(parsed[1].districtName, 'Bengaluru Rural');
  assert.equal(parsed[1].districtLgdCode, 523);
});

test('parses NHAI field units from roster text', () => {
  const text = `
National Highways Authority of India
Annexure: Regional Offices and Project Implementation Units
Regional Office - Bengaluru
PIU - Bengaluru
PIU - Mangalore
Regional Office - Mumbai
PIU - Pune
PIU - Nagpur
`;

  const units = parseFieldUnitsFromText(text);
  assert.ok(units.length >= 4);
  const ro = units.find((u) => u.name === 'RO Bengaluru');
  assert.ok(ro);
  assert.equal(ro?.unitKind, 'regional_office');

  const piu = units.find((u) => u.name === 'PIU Bengaluru');
  assert.ok(piu);
  assert.equal(piu?.unitKind, 'piu');
  assert.equal(piu?.parentUnitId, ro?.id);
});

test('baseline datasets satisfy minimum threshold guards', () => {
  assert.ok(BASELINE_DISTRICT_WORKS.length >= 30, `District works count: ${BASELINE_DISTRICT_WORKS.length}`);
  assert.ok(BASELINE_FIELD_UNITS.length >= 30, `Field units count: ${BASELINE_FIELD_UNITS.length}`);
});
