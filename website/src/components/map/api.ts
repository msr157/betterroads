import { API_URL } from '@/lib/constants';

/**
 * Public map API — thin typed wrappers over /api/public/*.
 * All endpoints are unauthenticated and may legitimately return empty data
 * before launch; callers treat "no rows" as a normal state, not an error.
 */

export type TimelineDay = {
  day: string; // YYYY-MM-DD
  segmentsUpdated: number;
  avgRqi: number | null;
  eventCount: number;
  sectionsNew: number;
  conditionChanges: number;
  potholeSignals: number;
};

export type TimelineData = {
  ok: boolean;
  earliest: string | null;
  latest: string | null;
  days: TimelineDay[];
};

export type RoadSegment = {
  segmentKey: string;
  centerLat: number;
  centerLon: number;
  geometry: [number, number][]; // [lat, lon] pairs
  rqi: number; // 0–100
  sampleCount: number;
  eventCount: number;
  lastEvidenceAt: string | null;
};

export type RoadEvent = {
  id: string;
  type: 'POTHOLE' | 'BUMP' | 'SPEED_BREAKER' | 'SWERVE' | 'MANUAL_REPORT';
  severity: number; // 0–1
  occurredAt: string;
  lat: number;
  lon: number;
  speedKmh: number | null;
  segmentKey: string | null;
  accuracyM: number | null;
  locationQuality: string | null;
  potholeHotspotId: string | null;
};

export type PotholeHotspot = {
  id: string;
  lat: number;
  lon: number;
  accuracyM: number | null;
  detectionCount: number;
  distinctJourneyCount: number;
  firstDetectedAt: string;
  lastDetectedAt: string;
  averageSeverity: number;
  maximumSeverity: number;
  confidence: 'possible' | 'repeated' | 'regional';
  aggregateCount?: number;
};

export type Bbox = { minLat: number; maxLat: number; minLon: number; maxLon: number };

function bboxParams(bbox: Bbox): URLSearchParams {
  return new URLSearchParams({
    minLat: String(bbox.minLat),
    maxLat: String(bbox.maxLat),
    minLon: String(bbox.minLon),
    maxLon: String(bbox.maxLon),
  });
}

export async function fetchTimeline(): Promise<TimelineData> {
  const res = await fetch(`${API_URL}/api/public/timeline`);
  if (!res.ok) throw new Error(`timeline request failed (${res.status})`);
  return res.json();
}

export type PublicStats = {
  segments: number;
  events: number;
  journeys: number;
  daysOfData: number;
  avgRqi: number | null;
  kmRidden: number;
  lastUpdatedAt: string | null;
};

/** Headline aggregates for the public panel; null when the API has none yet. */
export async function fetchStats(): Promise<PublicStats | null> {
  const res = await fetch(`${API_URL}/api/public/stats`);
  if (!res.ok) throw new Error(`stats request failed (${res.status})`);
  const data = await res.json();
  return data.stats ?? null;
}

/** Road segments in the bbox; omit `at` for the current state. */
export async function fetchRoads(
  bbox: Bbox,
  at: string | undefined,
  signal: AbortSignal,
): Promise<RoadSegment[]> {
  const params = bboxParams(bbox);
  if (at) params.set('at', at);
  const res = await fetch(`${API_URL}/api/public/roads?${params}`, { signal });
  if (!res.ok) throw new Error(`roads request failed (${res.status})`);
  const data = await res.json();
  return data.segments ?? [];
}

/** Events in the bbox between `from` and `to` (inclusive days). */
export async function fetchEvents(
  bbox: Bbox,
  from: string | undefined,
  to: string | undefined,
  signal: AbortSignal,
): Promise<RoadEvent[]> {
  const params = bboxParams(bbox);
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  const res = await fetch(`${API_URL}/api/public/events?${params}`, { signal });
  if (!res.ok) throw new Error(`events request failed (${res.status})`);
  const data = await res.json();
  return data.events ?? [];
}

export async function fetchHotspots(
  bbox: Bbox,
  at: string | undefined,
  zoom: number,
  signal: AbortSignal,
): Promise<{ hotspots: PotholeHotspot[]; aggregate: boolean; truncated: boolean }> {
  const params = bboxParams(bbox);
  if (at) params.set('at', at);
  params.set('zoom', String(zoom));
  const res = await fetch(`${API_URL}/api/public/hotspots?${params}`, { signal });
  if (!res.ok) throw new Error(`hotspots request failed (${res.status})`);
  const data = await res.json();
  return { hotspots: data.hotspots ?? [], aggregate: !!data.aggregate, truncated: !!data.truncated };
}

/* ── Day arithmetic (UTC, so no DST/timezone drift in the day list) ───── */

const DAY_MS = 86_400_000;

/** Every calendar day from `earliest` to `latest`, inclusive. */
export function dayRange(earliest: string, latest: string): string[] {
  const out: string[] = [];
  const end = Date.parse(`${latest}T00:00:00Z`);
  for (let t = Date.parse(`${earliest}T00:00:00Z`); t <= end; t += DAY_MS) {
    out.push(new Date(t).toISOString().slice(0, 10));
  }
  return out;
}

export function addDays(day: string, n: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
}

/** "1 Aug 2026" — matches the site's Indian date style. */
export function formatDay(day: string): string {
  return new Date(`${day}T00:00:00`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export type Contributor = { id: number; name: string; mappedKm: number; journeyCount: number; contributingSince: string; lastContributionAt: string };
export type PublicContract = {
  id: number;
  roadName: string;
  city: string;
  ward: string | null;
  contractorName: string;
  tenderReference: string | null;
  startDate: string | null;
  endDate: string | null;
  budget: number | null;
  status: string;
  guaranteeUntil: string | null;
  publishedAt: string | null;
  geometry: GeoJSON.Geometry | null;
  agency?: string | null;
  divisionUnit?: string | null;
  workClass?: string | null;
  sanctionedEstimate?: number | null;
  awardedBid?: number | null;
  dlpMonths?: number | null;
  dlpEndDate?: string | null;
  flagsMask?: number | null;
  matchedRoadName?: string | null;
  ledgerCity?: string | null;
  contractorWorksWon?: number | null;
  contractorDebarred?: boolean | null;
};

export type CivicLedgerResponse = {
  ok: boolean;
  segment: { segmentKey: string; currentRqi: number; sampleCount: number; eventCount: number } | null;
  contracts: Array<{
    id: number;
    roadName: string;
    city: string;
    tenderReference: string | null;
    status: string;
    agency: string | null;
    contractorName: string;
    sanctionedEstimate: number | null;
    awardedBid: number | null;
    dlpMonths: number | null;
    dlpEndDate: string | null;
    guaranteeUntil: string | null;
    contractorWorksWon: number | null;
  }>;
  officials: Array<{ role: string; officeOrWard: string | null; personName: string | null; party: string | null; city: string }>;
  disclaimer: string;
};

export async function fetchSegmentCivic(segmentKey: string): Promise<CivicLedgerResponse> {
  const res = await fetch(`${API_URL}/api/public/roads/${encodeURIComponent(segmentKey)}/civic`);
  if (!res.ok) throw new Error(`civic ledger request failed (${res.status})`);
  return res.json();
}

export async function fetchLeaderboard(period: 'monthly' | 'lifetime'): Promise<Contributor[]> {
  const res = await fetch(`${API_URL}/api/public/leaderboard?period=${period}`);
  if (!res.ok) throw new Error('leaderboard request failed');
  return (await res.json()).contributors ?? [];
}

export type HighwayStretch = {
  id?: string;
  nhNumber: string;
  oldNhNumber: string | null;
  description: string;
  stateUt: string;
  lengthKm: number | null;
  sourceUrl: string;
  sourceAsOf: string;
  fetchedAt: string;
  authorityName: string;
  authorityUrl: string;
  authorityNote: string;
  stateDepartmentName: string | null;
  stateDepartmentUrl: string | null;
  stateDepartmentNote: string | null;
  roadName?: string | null;
  roadClass?: string | null;
  kind?: 'schedule' | 'mapped';
};

export type PlaceReference = {
  id: string;
  lgdCode: number;
  kind: 'state' | 'district' | 'subdistrict' | 'block' | 'ulb';
  name: string;
  nameLocal: string | null;
  parentId: string | null;
  stateUt: string;
  census2011Code: string | null;
  fetchedAt: string;
};

export type DistrictRoadWork = {
  id: string;
  districtLgdCode: number | null;
  stateUt: string;
  districtName: string;
  scheme: string;
  roadCount: number;
  lengthKm: number;
  expenditure: number | null;
  sourceUrl: string;
  asOf: string;
  fetchedAt: string;
};

export type FieldUnit = {
  id: string;
  agency: string;
  unitKind: string;
  name: string;
  stateUt: string;
  parentUnitId: string | null;
  sourceUrl: string;
  sourceAsOf: string;
  fetchedAt: string;
};

export type HighwayLookup = {
  ok: boolean;
  disclaimer: string;
  hint?: string;
  error?: string;
  source?: { title: string; publisher: string; url: string; pageUrl: string; asOf: string; retrievedAt: string | null } | null;
  mapSource?: { title: string; publisher: string; url: string; pageUrl: string; asOf: string } | null;
  placesSource?: { title: string; publisher: string; url: string; pageUrl: string; asOf: string } | null;
  worksSource?: { title: string; publisher: string; url: string; pageUrl: string; asOf: string } | null;
  fieldUnitsSource?: { title: string; publisher: string; url: string; pageUrl: string; asOf: string } | null;
  stretches: HighwayStretch[];
  places?: PlaceReference[];
  districtWorks?: DistrictRoadWork[];
  fieldUnits?: FieldUnit[];
};

export async function fetchHighways(nh: string, state: string, district?: string): Promise<HighwayLookup> {
  const params = new URLSearchParams();
  if (nh.trim()) params.set('nh', nh.trim());
  if (state.trim()) params.set('state', state.trim());
  if (district?.trim()) params.set('district', district.trim());
  const res = await fetch(`${API_URL}/api/public/reference/highways?${params}`);
  const body = await res.json();
  if (!res.ok && !body?.disclaimer) throw new Error('authority lookup failed');
  return body;
}

export type AuthorityRoadsGeojson = {
  ok: boolean;
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    properties: Record<string, unknown> | null;
    geometry: { type: string; coordinates: unknown };
  }>;
  geometryAvailable: boolean;
  disclaimer: string;
  conflictNote?: string;
  error?: string;
  mapSource?: { title: string; publisher: string; url: string; pageUrl: string; asOf: string };
};

/** Mapped OSM authority overlay (empty until reference.roads.geometry is populated). */
export async function fetchAuthorityRoadsGeojson(
  nh: string,
  state: string,
  bbox?: Bbox,
  signal?: AbortSignal,
): Promise<AuthorityRoadsGeojson> {
  const params = new URLSearchParams();
  if (nh.trim()) params.set('nh', nh.trim());
  if (state.trim()) params.set('state', state.trim());
  if (bbox) params.set('bbox', `${bbox.minLon},${bbox.minLat},${bbox.maxLon},${bbox.maxLat}`);
  const res = await fetch(`${API_URL}/api/public/reference/roads-geojson?${params}`, { signal });
  const body = await res.json();
  if (!res.ok && !body?.disclaimer) throw new Error('authority geometry failed');
  return body;
}

export async function fetchContracts(): Promise<PublicContract[]> {
  const res = await fetch(`${API_URL}/api/public/contracts`);
  if (!res.ok) throw new Error('contracts request failed');
  return (await res.json()).contracts ?? [];
}

/** A place returned by OpenStreetMap's Nominatim search service. */
export type IndiaPlace = {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  boundingbox: [string, string, string, string]; // south, north, west, east
  type: string;
  address?: {
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;
    state_district?: string;
    state?: string;
  };
};

/**
 * Explicit-submit place search. This is intentionally not autocomplete:
 * the public Nominatim service permits occasional user-triggered searches,
 * but not client-side search-as-you-type.
 */
export async function searchIndiaPlaces(query: string, signal: AbortSignal): Promise<IndiaPlace[]> {
  const params = new URLSearchParams({
    q: query,
    countrycodes: 'in',
    format: 'jsonv2',
    addressdetails: '1',
    limit: '5',
  });
  const res = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
    signal,
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`place search failed (${res.status})`);
  return res.json();
}
