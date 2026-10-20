import assert from 'node:assert/strict';
import test from 'node:test';
import { isDriveableRoad, tsvCell } from './importOsmRoads.js';

test('driveable classes include public roads and skip footpaths', () => {
  assert.equal(isDriveableRoad('residential'), true);
  assert.equal(isDriveableRoad('primary'), true);
  assert.equal(isDriveableRoad('track'), true);
  assert.equal(isDriveableRoad('footway'), false);
  assert.equal(isDriveableRoad('path'), false);
  assert.equal(isDriveableRoad(undefined), false);
});

test('tsv cells keep tabs and newlines out of the copy stream', () => {
  assert.equal(tsvCell(null), '\\N');
  assert.equal(tsvCell(''), '\\N');
  assert.equal(tsvCell('MG\tRoad\nEast'), 'MG Road East');
});
