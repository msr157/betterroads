/**
 * Field indices for Sarthak pub.s1d.me city road-ledger work rows.
 * Verified against Delhi Road Ledger package (2026-11).
 */
export const WORK = {
  PUB: 0,
  CLS: 1,
  ORG: 2,
  UNIT: 3,
  TITLE: 4,
  STAGE: 5,
  VAL: 6,
  L1: 7,
  L1V: 8,
  FIRM: 9,
  START: 10,
  DONE: 11,
  SRC: 12,
  PERIOD: 13,
  TIER: 14,
  CALLS: 15,
  ID: 16,
  BIDS: 17,
  MONTHS: 18,
  WHY: 19,
  STRETCH: 20,
  PAID: 21,
  AWARD: 22,
  INCHARGE: 23,
  SEG: 24,
  FLAGS: 25,
  FIRM2: 26,
  AC: 27,
  WARD: 28,
  COUNCIL: 29,
  PW: 30,
  DS: 31,
  CR: 32,
  AWL: 33,
} as const;

/**
 * Kanpur Road Ledger row indices (different package shape: `rows` not `works`).
 * Verified 2026-11 against pub.s1d.me/p/kanpur-road-ledger.
 */
export const KANPUR_ROW = {
  PUB: 0,
  TITLE: 1,
  VAL: 2,
  LOW: 3,
  FIRM: 4,
  STAGE: 5,
  LEVEL: 6,
  NAME: 7,
  AREA: 8,
  ID: 9,
  BIDS: 10,
  CLS: 11,
  CALLS: 12,
  CONF: 13,
  WHYC: 14,
  SEG: 15,
  DLP: 16,
  DONE: 17,
  END: 18,
  FLAGS: 19,
  FID: 20,
} as const;

export const CITY_LEDGERS = [
  { slug: 'delhi-road-ledger', city: 'Delhi', sourceId: 's1d-delhi-road-ledger' },
  { slug: 'kanpur-road-ledger', city: 'Kanpur', sourceId: 's1d-kanpur-road-ledger' },
] as const;

export type CityLedgerSpec = (typeof CITY_LEDGERS)[number];

export function mapLedgerStage(stage: string): string {
  const s = stage.trim().toLowerCase();
  if (s === 'aoc' || s === 'awarded') return 'completed';
  if (s === 'cancelled' || s === 'retender') return 'cancelled';
  if (s.includes('evaluation') || s.includes('opening') || s === 'to_be_opened') return 'planned';
  return 'active';
}

export function addMonthsIso(isoDate: string, months: number): string | null {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}/.test(isoDate) || !Number.isFinite(months) || months <= 0) {
    return null;
  }
  const d = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

export function normalizeFirmName(name: string): string {
  return name
    .replace(/^\/\d+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

type LonLat = [number, number];
type LineGeom = { type: 'LineString'; coordinates: LonLat[] } | { type: 'MultiLineString'; coordinates: LonLat[][] };

/** Decode a Google-encoded polyline into GeoJSON LineString [lon,lat][]. */
export function decodePolyline(encoded: string, precision = 5): LonLat[] {
  const coordinates: [number, number][] = [];
  let index = 0;
  let lat = 0;
  let lon = 0;
  const factor = 10 ** precision;

  while (index < encoded.length) {
    let result = 0;
    let shift = 0;
    let b: number;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;

    result = 0;
    shift = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    lon += result & 1 ? ~(result >> 1) : result >> 1;

    coordinates.push([lon / factor, lat / factor]);
  }
  return coordinates;
}

export function roadGeometryFromEncoded(parts: unknown): LineGeom | null {
  if (!Array.isArray(parts) || parts.length === 0) return null;
  const lines = parts
    .filter((p): p is string => typeof p === 'string' && p.length > 0)
    .map((p) => decodePolyline(p))
    .filter((coords) => coords.length >= 2);
  if (lines.length === 0) return null;
  if (lines.length === 1) return { type: 'LineString', coordinates: lines[0]! };
  return { type: 'MultiLineString', coordinates: lines };
}

export type LedgerPackage = {
  meta?: { as_of?: string; works_total?: number };
  city?: string;
  unit?: string;
  built?: string;
  roads?: Array<Record<string, unknown> & { n?: string; w?: number[]; g?: unknown } | LonLat[]>;
  works?: unknown[][];
  /** Kanpur-style tender rows */
  rows?: unknown[][];
  firms?: unknown[][];
};

export function detectLedgerFormat(pack: LedgerPackage): 'delhi' | 'kanpur' {
  if (Array.isArray(pack.rows) && pack.rows.length > 0) return 'kanpur';
  return 'delhi';
}

export function lonLatLineFromRoad(road: unknown): LineGeom | null {
  if (!Array.isArray(road) || road.length < 2) return null;
  if (typeof road[0] === 'number') return null;
  const coords = road.filter(
    (p): p is LonLat =>
      Array.isArray(p) && p.length >= 2 && typeof p[0] === 'number' && typeof p[1] === 'number',
  ) as LonLat[];
  if (coords.length < 2) return null;
  return { type: 'LineString', coordinates: coords };
}

export function extractLedgerBase64(html: string): string {
  const match = html.match(/<script type="text\/plain" id="data">([\s\S]*?)<\/script>/i);
  if (!match?.[1]) throw new Error('Ledger HTML missing #data payload');
  return match[1].trim();
}
