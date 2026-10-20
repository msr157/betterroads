import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeNhQuery, parseHighwaySchedule } from './parseHighwaySchedule.js';

const SAMPLE = `
Government of India
Ministry of Road Transport & Highways
Page 1 of 42
(1) (2) (3) (4) (5) (6) (7)
1 1 1 The highway connecting Uri, Baramula, Srinagar, Kargil and terminating
at Leh in State of Jammu & Kashmir.
1A &
1D
Jammu and
Kashmir
422.00
5 2 2 The highway starting from its junction with NH-15 near Dibrugarh in the
State of Assam connecting Sibsagar and Amguri in the State of Assam,
Mokokchung, Wokha and Kohima in the State of Nagaland, Imphal and
Churachandpur in the State of Manipur, Seling, Serchhip, Lawngtla and
terminating at Tuipang in the State of Mizoram.
37, 61,
39, 150
& 54
Assam 112.03
Nagaland 270.50
Manipur 459.60
Mizoram 483.50
`;

test('splits one NH into a row per state and keeps the route words', () => {
  const rows = parseHighwaySchedule(SAMPLE);
  assert.equal(rows.length, 5);
  assert.equal(rows[0].nhNumber, '1');
  assert.equal(rows[0].stateUt, 'Jammu and Kashmir');
  assert.equal(rows[0].lengthKm, 422);
  assert.equal(rows[0].oldNhNumber, '1A & 1D');
  assert.match(rows[0].description, /Uri, Baramula/);
  assert.deepEqual(rows.slice(1).map((row) => [row.nhNumber, row.stateUt, row.lengthKm]), [
    ['2', 'Assam', 112.03],
    ['2', 'Nagaland', 270.5],
    ['2', 'Manipur', 459.6],
    ['2', 'Mizoram', 483.5],
  ]);
  assert.equal(rows[1].oldNhNumber, '37, 61, 39, 150 & 54');
  assert.doesNotMatch(rows[1].description, /112\.03/);
});

test('normalizes NH search text', () => {
  assert.equal(normalizeNhQuery(' nh-44 '), '44');
  assert.equal(normalizeNhQuery('NH 102A'), '102A');
});
