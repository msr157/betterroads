import postgres from 'postgres';

export interface MatchSegmentContractsResult {
  ok: boolean;
  linksWritten: number;
  error: string | null;
}

/**
 * Link published ledger contracts to citizen road_segments via dual-key OSM
 * name match when available; otherwise skip (no invented geometry).
 *
 * Method: matched_road_name / road_name → reference.roads.name (ILIKE) →
 * segment_osm_links.osm_road_id / osm_way_id → segment_key.
 */
export async function matchSegmentContracts(databaseUrl: string): Promise<MatchSegmentContractsResult> {
  const sql = postgres(databaseUrl, { max: 1 });
  let linksWritten = 0;
  let error: string | null = null;

  try {
    // Prefer OSM dual-key path when Nightcrawler/backfill has populated links + names.
    const linked = await sql`
      INSERT INTO road_segment_contracts (segment_key, road_contract_id, confidence_tier, match_method)
      SELECT DISTINCT sol.segment_key, rc.id,
        COALESCE(rc.spatial_confidence, 2),
        'osm_name_via_segment_link'
      FROM road_contracts rc
      JOIN reference.roads rr
        ON rr.name IS NOT NULL
       AND (
         lower(rr.name) = lower(coalesce(rc.matched_road_name, rc.road_name))
         OR lower(rr.name) LIKE '%' || lower(coalesce(rc.matched_road_name, rc.road_name)) || '%'
       )
      JOIN segment_osm_links sol
        ON sol.osm_road_id = rr.id
        OR sol.osm_way_id = rr.osm_id
        OR sol.osm_way_id::text = replace(rr.id, 'osm-way-', '')
      WHERE rc.published = true
        AND coalesce(rc.matched_road_name, rc.road_name) IS NOT NULL
        AND length(coalesce(rc.matched_road_name, rc.road_name)) >= 4
      ON CONFLICT (segment_key, road_contract_id) DO UPDATE SET
        confidence_tier = LEAST(road_segment_contracts.confidence_tier, EXCLUDED.confidence_tier),
        match_method = EXCLUDED.match_method
      RETURNING segment_key
    `;
    linksWritten += linked.length;

    // Proximity fallback: contract LineString midpoint near segment centre (~120 m).
    const prox = await sql`
      INSERT INTO road_segment_contracts (segment_key, road_contract_id, confidence_tier, match_distance_m, match_method)
      SELECT rs.segment_key, rc.id, 3,
        (
          111320 * abs(rs.center_lat - ((rc.geometry->'coordinates'->0->>1)::float8 + (rc.geometry->'coordinates'->-1->>1)::float8) / 2)
          + 111320 * cos(radians(rs.center_lat))
            * abs(rs.center_lon - ((rc.geometry->'coordinates'->0->>0)::float8 + (rc.geometry->'coordinates'->-1->>0)::float8) / 2)
        ) AS dist_m,
        'geometry_midpoint_proximity'
      FROM road_contracts rc
      JOIN road_segments rs ON true
      WHERE rc.published = true
        AND rc.geometry IS NOT NULL
        AND rc.geometry->>'type' = 'LineString'
        AND jsonb_array_length(rc.geometry->'coordinates') >= 2
        AND abs(rs.center_lat - ((rc.geometry->'coordinates'->0->>1)::float8 + (rc.geometry->'coordinates'->-1->>1)::float8) / 2) < 0.0012
        AND abs(rs.center_lon - ((rc.geometry->'coordinates'->0->>0)::float8 + (rc.geometry->'coordinates'->-1->>0)::float8) / 2) < 0.0012
      ON CONFLICT (segment_key, road_contract_id) DO NOTHING
      RETURNING segment_key
    `;
    linksWritten += prox.length;
  } catch (err) {
    error = err instanceof Error ? err.message : String(err);
  } finally {
    await sql.end({ timeout: 5 });
  }

  return { ok: error == null, linksWritten, error };
}
