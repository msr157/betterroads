/**
 * Materialize a STANDARD collection v3 session into the public journeys /
 * road_segments / road_events tables so the public map updates even when the
 * client does not dual-upload traveldata.
 *
 * Candidate windows are mapped to provisional BUMP/POTHOLE events using
 * dynamicMagnitude.rms only — they are sensor anomalies, not labeled defects.
 * Segments get RQI from candidate density along the accepted GPS path.
 *
 * This path never reads model_registry. EXPERIMENT / TRAINING stages must not
 * paint the public map (see modelPaintGuard.ts). AI Nightcrawler rebuilds stay
 * in research tables until an approved promotion path exists.
 */
import { and, between, eq, sql } from 'drizzle-orm';
import type { z } from 'zod';
import { db } from '../db/index.js';
import {
  journeyRaw,
  journeys,
  potholeHotspots,
  roadEvents,
  roadSegments,
  segmentSnapshots,
} from '../db/schema.js';
import type { collectionSessionV3Schema } from './collectionSchema.js';
import { log } from './logger.js';
import { cellCenter, clampRqi, mergeRqi, segmentKeyFor } from './roadSegments.js';

type SessionPayload = z.infer<typeof collectionSessionV3Schema>;
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const SEGMENT_LENGTH_M = 300;

function haversineM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(a)));
}

function distanceMetres(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number },
): number {
  return haversineM(a.lat, a.lon, b.lat, b.lon);
}

/** Keep at most one fix per ~2s for storage/path; preserves start/end. */
export function downsampleLocationSamples<T extends { timestamp: number }>(
  samples: T[],
  minGapMs = 2_000,
): T[] {
  if (samples.length <= 2) return samples;
  const out: T[] = [samples[0]!];
  let last = samples[0]!.timestamp;
  for (let i = 1; i < samples.length - 1; i++) {
    const sample = samples[i]!;
    if (sample.timestamp - last >= minGapMs) {
      out.push(sample);
      last = sample.timestamp;
    }
  }
  const end = samples[samples.length - 1]!;
  if (out[out.length - 1] !== end) out.push(end);
  return out;
}

function buildSegments(payload: SessionPayload): Array<{
  segmentIndex: number;
  startLat: number;
  startLon: number;
  endLat: number;
  endLon: number;
  lengthM: number;
  rqiScore: number;
  eventCount: number;
  avgRms: number;
}> {
  const samples = payload.locationSamples;
  if (samples.length < 2) return [];
  const candidates = payload.featureWindows.filter(
    (window) => window.kind === 'CANDIDATE' && window.location?.lat != null && window.location?.lon != null,
  );

  const segments: ReturnType<typeof buildSegments> = [];
  let start = samples[0]!;
  let distance = 0;
  let segmentIndex = 0;
  let last = samples[0]!;

  const flush = (end: typeof samples[0]) => {
    const lengthM = Math.max(1, haversineM(start.lat, start.lon, end.lat, end.lon));
    const midLat = (start.lat + end.lat) / 2;
    const midLon = (start.lon + end.lon) / 2;
    const nearby = candidates.filter((window) => {
      const loc = window.location!;
      // Cover the full segment half-length (+ margin), not only the mid ~160 m.
      return distanceMetres({ lat: midLat, lon: midLon }, { lat: loc.lat, lon: loc.lon }) <= lengthM / 2 + 10;
    });
    const avgRms = nearby.length
      ? nearby.reduce((sum, window) => sum + window.features.dynamicMagnitude.rms, 0) / nearby.length
      : 0.5;
    const rqiScore = clampRqi(100 - nearby.length * 12 - avgRms * 8);
    segments.push({
      segmentIndex,
      startLat: start.lat,
      startLon: start.lon,
      endLat: end.lat,
      endLon: end.lon,
      lengthM,
      rqiScore,
      eventCount: nearby.length,
      avgRms,
    });
    segmentIndex += 1;
    start = end;
    distance = 0;
  };

  for (let i = 1; i < samples.length; i++) {
    const sample = samples[i]!;
    distance += haversineM(last.lat, last.lon, sample.lat, sample.lon);
    last = sample;
    if (distance >= SEGMENT_LENGTH_M) flush(sample);
  }
  if (distance >= 40 || segments.length === 0) flush(samples[samples.length - 1]!);
  return segments;
}

function buildEvents(payload: SessionPayload): Array<{
  id: string;
  type: 'POTHOLE' | 'BUMP';
  severity: number;
  timestamp: number;
  lat: number;
  lon: number;
  speedKmh?: number;
  altitudeM?: number;
}> {
  const events: ReturnType<typeof buildEvents> = [];
  for (const window of payload.featureWindows) {
    if (window.kind !== 'CANDIDATE' || !window.location) continue;
    if (window.location.quality === 'UNUSABLE') continue;
    const rms = window.features.dynamicMagnitude.rms;
    if (rms < 2.5) continue;
    const type = rms >= 6 ? 'POTHOLE' : 'BUMP';
    const severity = Math.min(1, Math.max(0.15, (rms - 2.5) / 10));
    events.push({
      id: window.windowId,
      type,
      severity,
      timestamp: Math.round(window.triggerAt ?? (window.startedAt + window.endedAt) / 2),
      lat: window.location.lat,
      lon: window.location.lon,
      speedKmh: window.location.speedKmh,
      altitudeM: window.location.altitudeM,
    });
  }
  return events;
}

export async function materializeCollectionJourney(
  tx: Tx,
  payload: SessionPayload,
  userId: number,
  deviceId: number,
): Promise<{ journeyId: string; segments: number; events: number } | null> {
  if (payload.collection.mode !== 'STANDARD') return null;
  if (payload.locationSamples.length < 2) return null;
  if (payload.journey.acceptedDistanceM < 50) return null;

  const journeyId = payload.sessionId;
  const [existing] = await tx.select({
    id: journeys.id,
    userId: journeys.userId,
    acceptedAt: journeys.acceptedAt,
  }).from(journeys).where(eq(journeys.id, journeyId)).limit(1);
  if (existing && existing.userId !== userId) {
    throw new Error('Journey ID belongs to another account.');
  }
  // Client dual-upload may have already accepted this journey — treat as idempotent.
  if (existing?.acceptedAt) {
    return { journeyId, segments: 0, events: 0 };
  }

  const samples = downsampleLocationSamples(payload.locationSamples);
  const segments = buildSegments({ ...payload, locationSamples: samples });
  if (segments.length === 0) return null;
  const events = buildEvents(payload);
  const durationS = Math.max(
    1,
    Math.round((payload.timing.endedAt - payload.timing.startedAt) / 1000),
  );
  const movingDurationS = Math.max(0, Math.round(payload.timing.movingDurationMs / 1000));
  const rqiScore = Math.round(
    segments.reduce((sum, segment) => sum + segment.rqiScore, 0) / segments.length,
  );

  const travelPayload = {
    schemaVersion: 2 as const,
    device: payload.device,
    journey: {
      id: journeyId,
      startedAt: payload.timing.startedAt,
      endedAt: payload.timing.endedAt,
      distanceM: payload.journey.acceptedDistanceM,
      durationS,
      avgSpeedKmh: payload.journey.averageMovingSpeedKmh,
      vehicleType: payload.collection.vehicleClass,
      phoneMountPosition: payload.collection.mountPosition,
      rqiScore,
      startLat: payload.journey.start.lat,
      startLon: payload.journey.start.lon,
      endLat: payload.journey.end.lat,
      endLon: payload.journey.end.lon,
      movingDurationS,
      stationaryDurationS: Math.max(0, durationS - movingDurationS),
      detectionAlgorithmVersion: 'collection-v3-materialize-v1',
      fixQuality: {
        reliableFixCount: payload.quality.reliableFixCount,
        rejectedFixCount: payload.quality.rejectedFixCount,
        meanAccuracyM: payload.quality.meanAccuracyM,
        bestAccuracyM: payload.quality.meanAccuracyM,
        worstAccuracyM: payload.quality.meanAccuracyM,
      },
    },
    segments,
    events,
    locationSamples: samples.map((sample) => ({
      lat: sample.lat,
      lon: sample.lon,
      timestamp: sample.timestamp,
      accuracyM: sample.accuracyM,
      speedKmh: sample.speedKmh,
    })),
    path: samples
      .filter((_, index) => index % 2 === 0)
      .map((sample) => [sample.lat, sample.lon, sample.timestamp] as [number, number, number]),
    source: 'collection-v3-materialize',
  };

  if (existing) {
    await tx.delete(journeyRaw).where(eq(journeyRaw.journeyId, journeyId));
    await tx.delete(journeys).where(eq(journeys.id, journeyId));
  }

  await tx.insert(journeys).values({
    id: journeyId,
    userId,
    deviceId,
    startedAt: new Date(payload.timing.startedAt),
    endedAt: new Date(payload.timing.endedAt),
    distanceM: payload.journey.acceptedDistanceM,
    durationS,
    avgSpeedKmh: payload.journey.averageMovingSpeedKmh,
    vehicleType: payload.collection.vehicleClass,
    phoneMountPosition: payload.collection.mountPosition,
    rqiScore,
    eventCount: events.length,
    startLat: payload.journey.start.lat,
    startLon: payload.journey.start.lon,
    endLat: payload.journey.end.lat,
    endLon: payload.journey.end.lon,
    schemaVersion: 2,
    qualityStatus: 'APPROVED',
    qualityReasons: ['MATERIALIZED_FROM_COLLECTION_V3'],
    qualityDiagnostics: { source: 'collection-v3-materialize-v1' },
    detectionAlgorithmVersion: 'collection-v3-materialize-v1',
    movingDurationS,
    stationaryDurationS: Math.max(0, durationS - movingDurationS),
    pipelineSource: 'COLLECTION_V3',
    materializedFromSessionId: journeyId,
  });
  await tx.insert(journeyRaw).values({ journeyId, payload: travelPayload });

  for (const event of events) {
    let potholeHotspotId: string | null = null;
    if (event.type === 'POTHOLE') {
      const key = segmentKeyFor(event.lat, event.lon);
      const latDelta = 20 / 110_540;
      const lonDelta = 20 / (111_320 * Math.cos((event.lat * Math.PI) / 180));
      const candidates = await tx.select().from(potholeHotspots).where(and(
        between(potholeHotspots.centerLat, event.lat - latDelta, event.lat + latDelta),
        between(potholeHotspots.centerLon, event.lon - lonDelta, event.lon + lonDelta),
      ));
      const nearest = candidates
        .map((hotspot) => ({
          hotspot,
          distance: distanceMetres(event, { lat: hotspot.centerLat, lon: hotspot.centerLon }),
        }))
        .filter(({ distance }) => distance <= 20)
        .sort((a, b) => a.distance - b.distance)[0]?.hotspot;
      potholeHotspotId = nearest?.id ?? `ph:${event.id}`;
      if (nearest) {
        await tx.update(potholeHotspots).set({ lastDetectedAt: new Date(event.timestamp) })
          .where(eq(potholeHotspots.id, nearest.id));
      } else {
        await tx.insert(potholeHotspots).values({
          id: potholeHotspotId,
          centerLat: event.lat,
          centerLon: event.lon,
          segmentKey: key,
          firstDetectedAt: new Date(event.timestamp),
          lastDetectedAt: new Date(event.timestamp),
        });
      }
    }
    await tx.insert(roadEvents).values({
      id: event.id,
      journeyId,
      type: event.type,
      severity: event.severity,
      occurredAt: new Date(event.timestamp),
      lat: event.lat,
      lon: event.lon,
      altitudeM: event.altitudeM ?? null,
      speedKmh: event.speedKmh ?? null,
      potholeHotspotId,
      segmentKey: segmentKeyFor(event.lat, event.lon),
    }).onConflictDoNothing();
  }

  const day = new Date(payload.timing.endedAt).toISOString().slice(0, 10);
  const eventsPerKey = new Map<string, number>();
  for (const event of events) {
    const key = segmentKeyFor(event.lat, event.lon);
    eventsPerKey.set(key, (eventsPerKey.get(key) ?? 0) + 1);
  }

  for (const seg of segments) {
    const midLat = (seg.startLat + seg.endLat) / 2;
    const midLon = (seg.startLon + seg.endLon) / 2;
    const key = segmentKeyFor(midLat, midLon);
    const segEvents = eventsPerKey.get(key) ?? 0;
    const [current] = await tx.select().from(roadSegments).where(eq(roadSegments.segmentKey, key)).limit(1);
    let rqi: number;
    let samplesCount: number;
    if (current) {
      rqi = mergeRqi(current.currentRqi, current.sampleCount, seg.rqiScore);
      samplesCount = current.sampleCount + 1;
      await tx.update(roadSegments).set({
        currentRqi: rqi,
        sampleCount: samplesCount,
        eventCount: current.eventCount + segEvents,
        lastUpdatedAt: sql`now()`,
      }).where(eq(roadSegments.segmentKey, key));
    } else {
      rqi = seg.rqiScore;
      samplesCount = 1;
      const center = cellCenter(key);
      await tx.insert(roadSegments).values({
        segmentKey: key,
        centerLat: center.lat,
        centerLon: center.lon,
        geometry: [[seg.startLat, seg.startLon], [seg.endLat, seg.endLon]],
        currentRqi: rqi,
        sampleCount: samplesCount,
        eventCount: segEvents,
      }).onConflictDoNothing();
    }
    await tx.insert(segmentSnapshots)
      .values({ segmentKey: key, day, rqi, sampleCount: samplesCount, eventCount: segEvents })
      .onConflictDoUpdate({
        target: [segmentSnapshots.segmentKey, segmentSnapshots.day],
        set: {
          rqi,
          sampleCount: samplesCount,
          eventCount: sql`${segmentSnapshots.eventCount} + ${segEvents}`,
        },
      });
  }

  await tx.update(journeys).set({ acceptedAt: sql`now()` }).where(eq(journeys.id, journeyId));
  log.info(
    'COLLECTION_MATERIALIZE',
    `Materialized collection ${journeyId} → journey with ${segments.length} segments, ${events.length} events`,
  );
  return { journeyId, segments: segments.length, events: events.length };
}
