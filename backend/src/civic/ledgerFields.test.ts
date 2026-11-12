import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KANPUR_ROW,
  WORK,
  addMonthsIso,
  decodePolyline,
  detectLedgerFormat,
  extractLedgerBase64,
  lonLatLineFromRoad,
  mapLedgerStage,
  normalizeFirmName,
} from './ledgerFields.js';
import { buildDlpNoticeDraft, DLP_NOTICE_DISCLAIMER } from './dlpNotice.js';

test('work field indices match Delhi ledger constants', () => {
  assert.equal(WORK.PUB, 0);
  assert.equal(WORK.ID, 16);
  assert.equal(WORK.MONTHS, 18);
  assert.equal(WORK.FIRM2, 26);
  assert.equal(WORK.AWL, 33);
});

test('mapLedgerStage normalises portal stages', () => {
  assert.equal(mapLedgerStage('AOC'), 'completed');
  assert.equal(mapLedgerStage('Cancelled'), 'cancelled');
  assert.equal(mapLedgerStage('Financial Bid Opening'), 'planned');
});

test('addMonthsIso advances warranty end', () => {
  assert.equal(addMonthsIso('2024-01-15', 12), '2025-01-15');
  assert.equal(addMonthsIso('', 12), null);
});

test('normalizeFirmName strips slash-year prefix', () => {
  assert.equal(normalizeFirmName('/1963Tewatia Construction'), 'Tewatia Construction');
});

test('decodePolyline returns lon-lat pairs', () => {
  // trivial: empty
  assert.deepEqual(decodePolyline(''), []);
});

test('extractLedgerBase64 finds payload', () => {
  const html = `<html><script type="text/plain" id="data">abc123</script></html>`;
  assert.equal(extractLedgerBase64(html), 'abc123');
  assert.throws(() => extractLedgerBase64('<html></html>'));
});

test('detectLedgerFormat distinguishes Kanpur rows package', () => {
  assert.equal(detectLedgerFormat({ rows: [['x']] }), 'kanpur');
  assert.equal(detectLedgerFormat({ works: [['x']] }), 'delhi');
});

test('kanpur row indices match package constants', () => {
  assert.equal(KANPUR_ROW.ID, 9);
  assert.equal(KANPUR_ROW.FID, 20);
  assert.equal(KANPUR_ROW.DONE, 17);
});

test('lonLatLineFromRoad builds LineString', () => {
  const g = lonLatLineFromRoad([
    [80.3, 26.4],
    [80.31, 26.41],
  ]);
  assert.equal(g?.type, 'LineString');
  assert.equal(g?.coordinates.length, 2);
});

test('DLP draft includes disclaimer and tender facts', () => {
  const text = buildDlpNoticeDraft({
    tenderReference: '2024_PWD_1',
    agency: 'PWD Delhi',
    divisionUnit: 'West Road Division',
    roadName: 'Ring Road',
    city: 'Delhi',
    workTitle: 'Resurfacing',
    contractorName: 'Example Infra',
    sanctionedEstimate: 1_000_000,
    awardedBid: 900_000,
    startDate: '2024-01-01',
    endDate: '2024-06-01',
    dlpMonths: 24,
    dlpEndDate: '2026-06-01',
    guaranteeUntil: '2026-06-01',
    currentRqi: 32,
    potholeCount: 4,
    segmentKey: '28.6:77.2',
  });
  assert.match(text, /DRAFT/);
  assert.ok(text.includes(DLP_NOTICE_DISCLAIMER));
  assert.match(text, /2024_PWD_1/);
  assert.match(text, /32 \/ 100/);
  assert.match(text, /not legal advice/i);
});
