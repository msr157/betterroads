/**
 * OSM way dual-key matching — OFF by default.
 *
 * When OSM_MAP_MATCH_ENABLED=true, links road_segments cells to nearby
 * reference.roads rows that already have geometry. Never rewrites segment_key
 * or deletes citizen RQI history.
 */
import { sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { log } from './logger.js';

export function osmMapMatchEnabled(): boolean {
  return process.env.OSM_MAP_MATCH_ENABLED === 'true';
}

export type OsmMatchResult = {
  enabled: boolean;
  considered: number;
  linked: number;
  skipped: number;
  dryRun: boolean;
};

/**
 * Soft match: for each unmatched segment whose cell center falls inside an
 * OSM road bbox, store the closest ref by bbox containment. Confidence is
 * intentionally low (0.35) until a real way-matcher lands.
 */
export async function runOsmMapMatch(options: { dryRun?: boolean; limit?: number } = {}): Promise<OsmMatchResult> {
  const dryRun = options.dryRun === true;
  const limit = Math.min(5_000, Math.max(1, options.limit ?? 500));

  if (!osmMapMatchEnabled() && !dryRun) {
    return { enabled: false, considered: 0, linked: 0, skipped: 0, dryRun };
  }

  const candidates = await db.execute(sql`
    SELECT rs.segment_key AS "segmentKey",
           rs.center_lat AS "centerLat",
           rs.center_lon AS "centerLon"
    FROM road_segments rs
    LEFT JOIN segment_osm_links l ON l.segment_key = rs.segment_key
    WHERE l.segment_key IS NULL
    ORDER BY rs.last_updated_at DESC NULLS LAST
    LIMIT ${limit}
  `) as unknown as Array<{ segmentKey: string; centerLat: number; centerLon: number }>;

  let linked = 0;
  let skipped = 0;

  for (const cell of candidates) {
    const hits = await db.execute(sql`
      SELECT id, osm_id AS "osmId"
      FROM reference.roads
      WHERE geometry IS NOT NULL
        AND bbox_min_lat IS NOT NULL
        AND ${cell.centerLat} BETWEEN bbox_min_lat AND bbox_max_lat
        AND ${cell.centerLon} BETWEEN bbox_min_lon AND bbox_max_lon
      ORDER BY osm_id
      LIMIT 1
    `) as unknown as Array<{ id: string; osmId: number }>;

    const hit = hits[0];
    if (!hit) {
      skipped += 1;
      continue;
    }

    if (!dryRun) {
      await db.execute(sql`
        INSERT INTO segment_osm_links (segment_key, osm_way_id, osm_road_id, confidence, match_method, stats)
        VALUES (
          ${cell.segmentKey},
          ${hit.osmId},
          ${hit.id},
          0.35,
          'bbox_containment_v1',
          ${JSON.stringify({ centerLat: cell.centerLat, centerLon: cell.centerLon })}::jsonb
        )
        ON CONFLICT (segment_key) DO NOTHING
      `);
    }
    linked += 1;
  }

  log.info(
    'OSM_MAP_MATCH',
    `considered=${candidates.length} linked=${linked} skipped=${skipped} dryRun=${dryRun} enabled=${osmMapMatchEnabled()}`,
  );

  return {
    enabled: osmMapMatchEnabled(),
    considered: candidates.length,
    linked,
    skipped,
    dryRun,
  };
}
