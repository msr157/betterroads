import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import {
  AUTHORITY_DISCLAIMER,
  MORTH_NH_SOURCE,
  OSM_INDIA_SOURCE,
  LGD_INDIA_SOURCE,
  PMGSY_WORKS_SOURCE,
  NHAI_FIELD_UNITS_SOURCE,
} from '../reference/disclaimer.js';
import { normalizeNhQuery } from '../reference/parseHighwaySchedule.js';

function isHighwayNumber(value: string): boolean {
  const compact = value.trim().toUpperCase().replace(/^NH[-\s]*/, '').replace(/\s+/g, '');
  return /^\d{1,4}[A-Z]{0,2}$/.test(compact);
}

const router = new Hono();
const CACHE = { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600' };

router.get('/authorities', async (c) => {
  try {
    const authorities = await db.execute(sql`
      SELECT a.id, a.name, a.kind, a.jurisdiction, a.website_url AS "websiteUrl",
             a.role_note AS "roleNote", a.state_ut AS "stateUt",
             c.checked_at AS "checkedAt", c.http_status AS "httpStatus", c.ok AS "linkOk"
      FROM reference.authorities a
      LEFT JOIN LATERAL (
        SELECT checked_at, http_status, ok
        FROM reference.authority_checks
        WHERE authority_id = a.id
        ORDER BY checked_at DESC
        LIMIT 1
      ) c ON true
      ORDER BY a.kind, a.name
    `);
    return c.json({ ok: true, disclaimer: AUTHORITY_DISCLAIMER, authorities }, 200, CACHE);
  } catch (error) {
    console.error('[reference] authorities', error);
    return c.json({ ok: false, disclaimer: AUTHORITY_DISCLAIMER, error: 'Authority directory is not loaded yet.' }, 503);
  }
});

router.get(
  '/highways',
  zValidator('query', z.object({
    nh: z.string().trim().max(120).optional(),
    state: z.string().trim().max(80).optional(),
    district: z.string().trim().max(80).optional(),
  })),
  async (c) => {
    const query = c.req.valid('query');
    const rawNh = query.nh?.trim() ?? '';
    const nh = rawNh ? normalizeNhQuery(rawNh) : '';
    const state = (query.state?.trim() ?? '').replace(/[%_\\]/g, '');
    const district = (query.district?.trim() ?? '').replace(/[%_\\]/g, '');

    if (!nh && !state && !district) {
      return c.json({
        ok: true,
        disclaimer: AUTHORITY_DISCLAIMER,
        stretches: [],
        places: [],
        districtWorks: [],
        fieldUnits: [],
        hint: 'Enter a highway number, a road name, a district, or a state.',
      }, 200, CACHE);
    }

    try {
      const source = await db.execute(sql`
        SELECT id, title, publisher, url, page_url AS "pageUrl", statement_as_of AS "asOf",
               retrieved_at AS "retrievedAt", last_status AS "lastStatus", row_count AS "rowCount"
        FROM reference.sources
        WHERE id = ${MORTH_NH_SOURCE.id}
      `);

      const schedule = await db.execute(sql`
        SELECT s.id,
               s.nh_number AS "nhNumber",
               s.old_nh_number AS "oldNhNumber",
               s.description,
               s.state_ut AS "stateUt",
               s.length_km AS "lengthKm",
               s.source_url AS "sourceUrl",
               s.source_as_of AS "sourceAsOf",
               s.fetched_at AS "fetchedAt",
               a.name AS "authorityName",
               a.website_url AS "authorityUrl",
               a.role_note AS "authorityNote",
               d.name AS "stateDepartmentName",
               d.website_url AS "stateDepartmentUrl",
               d.role_note AS "stateDepartmentNote",
               NULL::text AS "roadName",
               'national_highway' AS "roadClass",
               'schedule' AS kind
        FROM reference.highway_stretches s
        JOIN reference.authorities a ON a.id = s.authority_id
        LEFT JOIN reference.authorities d ON d.state_ut = s.state_ut
        WHERE (
          ${nh} = ''
          OR upper(s.nh_number) = ${nh}
          OR (${!isHighwayNumber(rawNh)} AND s.description ILIKE ${'%' + rawNh.replace(/[%_\\]/g, '') + '%'})
        )
          AND (${state} = '' OR s.state_ut ILIKE ${'%' + state + '%'})
          AND (${district} = '' OR s.description ILIKE ${'%' + district + '%'})
        ORDER BY s.nh_number, s.state_ut
        LIMIT 40
      `);

      const mapped = await mappedRoads(rawNh, nh, state, district);
      const stretches = [...schedule, ...mapped].slice(0, 40);

      // District / Place hierarchy search
      const places = await searchPlaces(district, rawNh, state);
      const districtWorks = await searchDistrictWorks(district, rawNh, state);
      const fieldUnits = await searchFieldUnits(district, rawNh, state);

      return c.json({
        ok: true,
        disclaimer: AUTHORITY_DISCLAIMER,
        source: source[0] ?? null,
        mapSource: mapped.length ? {
          id: OSM_INDIA_SOURCE.id,
          title: OSM_INDIA_SOURCE.title,
          publisher: OSM_INDIA_SOURCE.publisher,
          url: OSM_INDIA_SOURCE.url,
          pageUrl: OSM_INDIA_SOURCE.pageUrl,
          asOf: OSM_INDIA_SOURCE.asOf,
        } : null,
        placesSource: places.length ? {
          id: LGD_INDIA_SOURCE.id,
          title: LGD_INDIA_SOURCE.title,
          publisher: LGD_INDIA_SOURCE.publisher,
          url: LGD_INDIA_SOURCE.url,
          pageUrl: LGD_INDIA_SOURCE.pageUrl,
          asOf: LGD_INDIA_SOURCE.asOf,
        } : null,
        worksSource: districtWorks.length ? {
          id: PMGSY_WORKS_SOURCE.id,
          title: PMGSY_WORKS_SOURCE.title,
          publisher: PMGSY_WORKS_SOURCE.publisher,
          url: PMGSY_WORKS_SOURCE.url,
          pageUrl: PMGSY_WORKS_SOURCE.pageUrl,
          asOf: PMGSY_WORKS_SOURCE.asOf,
        } : null,
        fieldUnitsSource: fieldUnits.length ? {
          id: NHAI_FIELD_UNITS_SOURCE.id,
          title: NHAI_FIELD_UNITS_SOURCE.title,
          publisher: NHAI_FIELD_UNITS_SOURCE.publisher,
          url: NHAI_FIELD_UNITS_SOURCE.url,
          pageUrl: NHAI_FIELD_UNITS_SOURCE.pageUrl,
          asOf: NHAI_FIELD_UNITS_SOURCE.asOf,
        } : null,
        stretches,
        places,
        districtWorks,
        fieldUnits,
      }, 200, CACHE);
    } catch (error) {
      console.error('[reference] highways', error);
      return c.json({ ok: false, disclaimer: AUTHORITY_DISCLAIMER, error: 'Highway authority data is not loaded yet.' }, 503);
    }
  },
);

async function searchPlaces(district: string, rawNh: string, state: string) {
  const searchTerm = district || (!isHighwayNumber(rawNh) && rawNh.length >= 3 ? rawNh.replace(/[%_\\]/g, '') : '');
  if (!searchTerm && !state) return [];

  try {
    return await db.execute(sql`
      SELECT id,
             lgd_code AS "lgdCode",
             kind,
             name,
             name_local AS "nameLocal",
             parent_id AS "parentId",
             state_ut AS "stateUt",
             census_2011_code AS "census2011Code",
             fetched_at AS "fetchedAt"
      FROM reference.places
      WHERE (${searchTerm} != '' AND (name ILIKE ${'%' + searchTerm + '%'} OR (${district} != '' AND state_ut ILIKE ${'%' + district + '%'})))
        AND (${state} = '' OR state_ut ILIKE ${'%' + state + '%'})
      ORDER BY
        CASE kind
          WHEN 'district' THEN 1
          WHEN 'ulb' THEN 2
          WHEN 'subdistrict' THEN 3
          WHEN 'block' THEN 4
          ELSE 5
        END,
        name
      LIMIT 20
    `);
  } catch (error) {
    console.error('[reference] places query', error);
    return [];
  }
}

async function searchDistrictWorks(district: string, rawNh: string, state: string) {
  const searchTerm = district || (!isHighwayNumber(rawNh) && rawNh.length >= 3 ? rawNh.replace(/[%_\\]/g, '') : '');
  if (!searchTerm && !state) return [];

  try {
    return await db.execute(sql`
      SELECT id,
             district_lgd_code AS "districtLgdCode",
             state_ut AS "stateUt",
             district_name AS "districtName",
             scheme,
             road_count AS "roadCount",
             length_km AS "lengthKm",
             expenditure,
             source_url AS "sourceUrl",
             as_of AS "asOf",
             fetched_at AS "fetchedAt"
      FROM reference.district_road_works
      WHERE (${searchTerm} != '' AND (district_name ILIKE ${'%' + searchTerm + '%'} OR (${district} != '' AND state_ut ILIKE ${'%' + district + '%'})))
        AND (${state} = '' OR state_ut ILIKE ${'%' + state + '%'})
      ORDER BY length_km DESC
      LIMIT 20
    `);
  } catch (error) {
    console.error('[reference] district works query', error);
    return [];
  }
}

async function searchFieldUnits(district: string, rawNh: string, state: string) {
  const searchTerm = district || (!isHighwayNumber(rawNh) && rawNh.length >= 3 ? rawNh.replace(/[%_\\]/g, '') : '');
  if (!searchTerm && !state) return [];

  try {
    return await db.execute(sql`
      SELECT id,
             agency,
             unit_kind AS "unitKind",
             name,
             state_ut AS "stateUt",
             parent_unit_id AS "parentUnitId",
             source_url AS "sourceUrl",
             source_as_of AS "sourceAsOf",
             fetched_at AS "fetchedAt"
      FROM reference.field_units
      WHERE (
        (${searchTerm} != '' AND (name ILIKE ${'%' + searchTerm + '%'} OR state_ut ILIKE ${'%' + searchTerm + '%'}))
        OR (${state} != '' AND state_ut ILIKE ${'%' + state + '%'})
      )
      ORDER BY CASE unit_kind WHEN 'regional_office' THEN 1 ELSE 2 END, name
      LIMIT 20
    `);
  } catch (error) {
    console.error('[reference] field units query', error);
    return [];
  }
}

/**
 * Optional GeoJSON overlay for mapped OSM ways that already have geometry.
 * Schedule (MoRTH) rows have no geometry — never invent polylines for them.
 */
router.get(
  // Avoid `.geojson` suffix — Hono treats dotted last segments as static-like and 404s.
  '/roads-geojson',
  zValidator('query', z.object({
    nh: z.string().trim().max(120).optional(),
    state: z.string().trim().max(80).optional(),
    bbox: z.string().trim().max(120).optional(),
    limit: z.coerce.number().int().min(1).max(500).optional(),
  })),
  async (c) => {
    const query = c.req.valid('query');
    const rawNh = query.nh?.trim() ?? '';
    const nh = rawNh ? normalizeNhQuery(rawNh) : '';
    const state = (query.state?.trim() ?? '').replace(/[%_\\]/g, '');
    const limit = query.limit ?? 80;
    let bboxFilter = sql`TRUE`;
    if (query.bbox) {
      const parts = query.bbox.split(',').map(Number);
      if (parts.length === 4 && parts.every((n) => Number.isFinite(n))) {
        const [minLon, minLat, maxLon, maxLat] = parts;
        bboxFilter = sql`
          bbox_min_lat IS NOT NULL
          AND bbox_max_lat >= ${minLat}
          AND bbox_min_lat <= ${maxLat}
          AND bbox_max_lon >= ${minLon}
          AND bbox_min_lon <= ${maxLon}
        `;
      }
    }

    try {
      const rows = await db.execute(sql`
        SELECT id,
               osm_id AS "osmId",
               name,
               ref,
               highway_class AS "highwayClass",
               state_ut AS "stateUt",
               source_url AS "sourceUrl",
               geometry
        FROM reference.roads
        WHERE geometry IS NOT NULL
          AND (${nh} = '' OR (
            ref ILIKE ${'%NH' + nh + '%'}
            OR ref ILIKE ${'%NH-' + nh + '%'}
            OR upper(replace(replace(coalesce(ref, ''), '-', ''), ' ', '')) LIKE ${'%' + nh + '%'}
          ))
          AND (${state} = '' OR state_ut ILIKE ${'%' + state + '%'})
          AND (${rawNh === '' || isHighwayNumber(rawNh)} OR name ILIKE ${'%' + rawNh.replace(/[%_\\]/g, '') + '%'} OR ref ILIKE ${'%' + rawNh.replace(/[%_\\]/g, '') + '%'})
          AND ${bboxFilter}
        ORDER BY osm_id
        LIMIT ${limit}
      `) as unknown as Array<{
        id: string;
        osmId: number;
        name: string | null;
        ref: string | null;
        highwayClass: string | null;
        stateUt: string | null;
        sourceUrl: string | null;
        geometry: { type: string; coordinates: unknown };
      }>;

      const features = rows.map((row) => ({
        type: 'Feature' as const,
        properties: {
          id: row.id,
          osmId: row.osmId,
          name: row.name,
          ref: row.ref,
          highwayClass: row.highwayClass,
          stateUt: row.stateUt,
          sourceUrl: row.sourceUrl,
          kind: 'mapped',
          attribution: '© OpenStreetMap contributors — not an official maintenance assignment',
        },
        geometry: row.geometry,
      }));

      return c.json({
        ok: true,
        type: 'FeatureCollection',
        features,
        geometryAvailable: features.length > 0,
        disclaimer: AUTHORITY_DISCLAIMER,
        conflictNote:
          'Authority / OSM overlays never replace citizen RQI paint. When both are visible, RQI is evidence from accepted journeys; dashed amber is mapped reference only.',
        mapSource: {
          id: OSM_INDIA_SOURCE.id,
          title: OSM_INDIA_SOURCE.title,
          publisher: OSM_INDIA_SOURCE.publisher,
          url: OSM_INDIA_SOURCE.url,
          pageUrl: OSM_INDIA_SOURCE.pageUrl,
          asOf: OSM_INDIA_SOURCE.asOf,
        },
      }, 200, CACHE);
    } catch (error) {
      console.error('[reference] roads.geojson', error);
      return c.json({
        ok: false,
        type: 'FeatureCollection',
        features: [],
        geometryAvailable: false,
        disclaimer: AUTHORITY_DISCLAIMER,
        error: 'Authority geometry is not loaded yet.',
      }, 503);
    }
  },
);

async function mappedRoads(raw: string, nh: string, state: string, district: string) {
  const name = raw.replace(/[%_\\]/g, '');
  if (name.length < 2 && !district) return [];
  const searchFilter = name || district;

  const columns = sql`
    id,
    COALESCE(ref, '') AS "nhNumber",
    NULL::text AS "oldNhNumber",
    COALESCE(name, ref, 'Unnamed mapped road') AS description,
    COALESCE(state_ut, '') AS "stateUt",
    NULL::float8 AS "lengthKm",
    source_url AS "sourceUrl",
    'OpenStreetMap extract' AS "sourceAsOf",
    fetched_at AS "fetchedAt",
    'OpenStreetMap contributors' AS "authorityName",
    'https://www.openstreetmap.org/copyright' AS "authorityUrl",
    'Mapped road segment from OpenStreetMap. This is not an official maintenance assignment.' AS "authorityNote",
    NULL::text AS "stateDepartmentName",
    NULL::text AS "stateDepartmentUrl",
    NULL::text AS "stateDepartmentNote",
    name AS "roadName",
    highway_class AS "roadClass",
    'mapped' AS kind
  `;
  try {
    if (isHighwayNumber(raw)) {
      return await db.execute(sql`
        SELECT ${columns}
        FROM reference.roads
        WHERE (
          ref ILIKE ${'%NH' + nh + '%'}
          OR ref ILIKE ${'%NH-' + nh + '%'}
          OR ref ILIKE ${'%NH ' + nh + '%'}
          OR upper(replace(replace(coalesce(ref, ''), '-', ''), ' ', '')) = ${nh}
        )
          AND (${state} = '' OR state_ut ILIKE ${'%' + state + '%'})
        LIMIT 20
      `);
    }
    if (searchFilter.length < 3) return [];
    return await db.execute(sql`
      SELECT ${columns}
      FROM reference.roads
      WHERE (name ILIKE ${'%' + searchFilter + '%'} OR ref ILIKE ${'%' + searchFilter + '%'})
        AND (${state} = '' OR state_ut ILIKE ${'%' + state + '%'})
      LIMIT 20
    `);
  } catch (error) {
    console.error('[reference] mapped roads', error);
    return [];
  }
}

export { router as referencePublicRouter };
