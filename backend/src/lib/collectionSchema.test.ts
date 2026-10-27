import assert from 'node:assert/strict';
import test from 'node:test';
import { collectionSessionV3Schema } from './collectionSchema.js';
import { validCollectionPayload } from './collectionTestFixture.js';

test('accepts a valid standard car collection payload', () => {
  assert.equal(collectionSessionV3Schema.safeParse(validCollectionPayload()).success, true);
});

test('rounds fractional Android GPS timestamps instead of rejecting the journey', () => {
  const payload = validCollectionPayload();
  const fractional = payload.locationSamples[0]!.timestamp + 0.4;
  payload.locationSamples[0]!.timestamp = fractional;
  payload.journey.start.timestamp = fractional;
  const result = collectionSessionV3Schema.safeParse(payload);
  assert.equal(result.success, true);
  if (result.success) assert.equal(result.data.locationSamples[0]!.timestamp, Math.round(fractional));
});

test('rounds fractional timing durations and sample counts without rejecting the journey', () => {
  const payload = validCollectionPayload();
  payload.timing.movingDurationMs = 27415.342;
  payload.timing.stationaryDurationMs = 2584.912;
  const result = collectionSessionV3Schema.safeParse(payload);
  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.timing.movingDurationMs, 27415);
    assert.equal(result.data.timing.stationaryDurationMs, 2585);
  }
});

test('rejects cross-vehicle profile, subtype, and mount combinations', () => {
  const payload = validCollectionPayload();
  payload.collection.vehicleClass = 'BIKE';
  const result = collectionSessionV3Schema.safeParse(payload);
  assert.equal(result.success, false);
  if (!result.success) {
    const messages = result.error.issues.map((issue) => issue.message).join(' ');
    assert.match(messages, /Profile does not match vehicle class/);
    assert.match(messages, /Unsupported subtype/);
    assert.match(messages, /Unsupported mount/);
  }
});

test('rejects raw sensor object references in standard mode', () => {
  const payload = validCollectionPayload();
  payload.rawObjects.push({
    objectId: '50000000-0000-4000-8000-000000000005',
    windowId: payload.featureWindows[0]!.windowId,
    byteSize: 100,
    sha256: 'a'.repeat(64),
    contentType: 'application/json', contentEncoding: 'gzip', formatVersion: 1,
  });
  const result = collectionSessionV3Schema.safeParse(payload);
  assert.equal(result.success, false);
  if (!result.success) assert.match(result.error.issues.map((issue) => issue.message).join(' '), /STANDARD sessions cannot/);
});

test('requires vehicle-specific metadata and matching summary counts', () => {
  const payload = validCollectionPayload();
  delete payload.collection.vehicleMetadata.vehicleAgeBand;
  payload.quality.candidateCount = 0;
  const result = collectionSessionV3Schema.safeParse(payload);
  assert.equal(result.success, false);
  if (!result.success) {
    const messages = result.error.issues.map((issue) => issue.message).join(' ');
    assert.match(messages, /vehicleAgeBand/);
    assert.match(messages, /Candidate count/);
  }
});

test('sanitizes negative GPS heading and speed without rejecting', () => {
  const payload = validCollectionPayload();
  payload.locationSamples[0]!.headingDeg = -1 as unknown as number;
  payload.locationSamples[0]!.speedKmh = -5 as unknown as number;
  const result = collectionSessionV3Schema.safeParse(payload);
  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.locationSamples[0]!.headingDeg, undefined);
    assert.equal(result.data.locationSamples[0]!.speedKmh, 0);
  }
});

test('accepts merged encounters up to 30s and fractional bracketGapMs', () => {
  const payload = validCollectionPayload();
  payload.featureWindows[0]!.features.context.durationMs = 15_000;
  payload.featureWindows[0]!.features.context.accelerometerSampleCount = 1_500;
  if (payload.featureWindows[0]!.location) {
    payload.featureWindows[0]!.location.bracketGapMs = 1500.6;
  }
  const result = collectionSessionV3Schema.safeParse(payload);
  assert.equal(result.success, true);
  if (result.success && result.data.featureWindows[0]!.location) {
    assert.equal(result.data.featureWindows[0]!.location.bracketGapMs, 1501);
  }
});

