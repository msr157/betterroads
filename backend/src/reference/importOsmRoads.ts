import { createReadStream, createWriteStream } from 'node:fs';
import { rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import parseOSM from 'osm-pbf-parser';
import postgres from 'postgres';
import { OSM_INDIA_SOURCE } from './disclaimer.js';

/** Below this, a parse is treated as truncated and the previous table is kept. */
const MIN_ROADS = 200_000;

const DRIVEABLE = new Set([
  'motorway', 'motorway_link',
  'trunk', 'trunk_link',
  'primary', 'primary_link',
  'secondary', 'secondary_link',
  'tertiary', 'tertiary_link',
  'unclassified', 'residential', 'living_street',
  'service', 'road', 'busway', 'track',
]);

type OsmItem = {
  type?: string;
  id?: number;
  tags?: Record<string, string>;
};

export function isDriveableRoad(highway: string | undefined): boolean {
  return !!highway && DRIVEABLE.has(highway);
}

export function tsvCell(value: string | null | undefined): string {
  if (value == null || value === '') return '\\N';
  return value.replace(/\\/g, '\\\\').replace(/[\t\r\n]/g, ' ').slice(0, 400);
}

export type RoadSyncResult = {
  ok: boolean;
  rowsWritten: number;
  error: string | null;
  sourceUrl: string;
};

export async function syncRoadNetwork(databaseUrl: string, pbfPath: string): Promise<RoadSyncResult> {
  const sql = postgres(databaseUrl, { max: 1, connect_timeout: 30 });
  const started = new Date();
  let rowsWritten = 0;
  let error: string | null = null;
  try {
    await upsertSource(sql);
    rowsWritten = await loadWays(sql, pbfPath, started);
  } catch (cause) {
    error = cause instanceof Error ? cause.message : 'Road import failed';
    error = error.replace(/postgres(?:ql)?:\/\/\S+/gi, 'postgresql://redacted');
  } finally {
    await sql`
      INSERT INTO reference.fetch_runs (source_id, started_at, finished_at, status, rows_written, error)
      VALUES (
        ${OSM_INDIA_SOURCE.id},
        ${started},
        now(),
        ${error ? 'failed' : 'ok'},
        ${rowsWritten},
        ${error ?? ''}
      )
    `.catch(() => undefined);
    await sql.end({ timeout: 5 });
  }
  return { ok: !error, rowsWritten, error, sourceUrl: OSM_INDIA_SOURCE.url };
}

async function upsertSource(sql: postgres.Sql) {
  await sql`
    INSERT INTO reference.sources (id, title, publisher, url, page_url, statement_as_of, retrieved_at, last_status)
    VALUES (
      ${OSM_INDIA_SOURCE.id},
      ${OSM_INDIA_SOURCE.title},
      ${OSM_INDIA_SOURCE.publisher},
      ${OSM_INDIA_SOURCE.url},
      ${OSM_INDIA_SOURCE.pageUrl},
      ${OSM_INDIA_SOURCE.asOf},
      now(),
      'running'
    )
    ON CONFLICT (id) DO UPDATE SET
      title = EXCLUDED.title,
      publisher = EXCLUDED.publisher,
      url = EXCLUDED.url,
      page_url = EXCLUDED.page_url,
      statement_as_of = EXCLUDED.statement_as_of,
      retrieved_at = now(),
      last_status = 'running',
      last_error = NULL
  `;
}

async function loadWays(sql: postgres.Sql, pbfPath: string, fetchedAt: Date): Promise<number> {
  await sql`DROP TABLE IF EXISTS reference.roads_load`;
  await sql`
    CREATE UNLOGGED TABLE reference.roads_load (
      id text,
      source_id text,
      osm_id bigint,
      name text,
      ref text,
      highway_class text,
      state_ut text,
      source_url text,
      fetched_at timestamptz,
      geometry jsonb,
      bbox_min_lat double precision,
      bbox_max_lat double precision,
      bbox_min_lon double precision,
      bbox_max_lon double precision
    )
  `;

  const stamp = fetchedAt.toISOString();
  const tsvPath = join(dirname(pbfPath), 'roads.tsv');
  let rows = 0;
  try {
    const out = createWriteStream(tsvPath);
    const parser = parseOSM();
    await pipeline(
      createReadStream(pbfPath),
      parser,
      new Writable({
        objectMode: true,
        write(items: OsmItem[], _encoding, callback) {
          let index = 0;
          const push = () => {
            while (index < items.length) {
              const item = items[index];
              index += 1;
              if (item.type !== 'way' || !isDriveableRoad(item.tags?.highway) || item.id == null) continue;
              const tags = item.tags ?? {};
              const line = [
                tsvCell(`osm-w-${item.id}`),
                tsvCell(OSM_INDIA_SOURCE.id),
                String(item.id),
                tsvCell(tags.name || tags['name:en'] || null),
                tsvCell(tags.ref || null),
                tsvCell(tags.highway),
                tsvCell(tags['addr:state'] || tags['is_in:state'] || null),
                tsvCell(`https://www.openstreetmap.org/way/${item.id}`),
                tsvCell(stamp),
              ].join('\t') + '\n';
              rows += 1;
              if (!out.write(line)) {
                out.once('drain', push);
                return;
              }
            }
            callback();
          };
          push();
        },
        final(callback) {
          out.end(callback);
        },
      }),
    );

    const incoming = await sql`
      COPY reference.roads_load (id, source_id, osm_id, name, ref, highway_class, state_ut, source_url, fetched_at)
      FROM STDIN WITH (FORMAT text)
    `.writable();
    await pipeline(createReadStream(tsvPath), incoming);
  } finally {
    await rm(tsvPath, { force: true });
  }

  if (rows < MIN_ROADS) {
    await sql`DROP TABLE IF EXISTS reference.roads_load`;
    throw new Error(`Parsed ${rows} driveable roads, below ${MIN_ROADS}. Previous road table kept.`);
  }

  await sql`ALTER TABLE reference.roads_load SET LOGGED`;
  await sql`ALTER TABLE reference.roads_load ADD PRIMARY KEY (id)`;
  await sql`CREATE INDEX roads_load_name_trgm ON reference.roads_load USING gin (name gin_trgm_ops)`;
  await sql`CREATE INDEX roads_load_ref_trgm ON reference.roads_load USING gin (ref gin_trgm_ops)`;
  await sql`CREATE INDEX roads_load_class_idx ON reference.roads_load (highway_class)`;
  await sql`
    CREATE INDEX roads_load_bbox_idx
    ON reference.roads_load (bbox_min_lat, bbox_max_lat, bbox_min_lon, bbox_max_lon)
    WHERE geometry IS NOT NULL
  `;

  // Preserve authority overlay geometries + dual-key links across metadata refresh.
  await sql.begin(async (tx) => {
    await tx`
      UPDATE reference.roads_load load
      SET geometry = old.geometry,
          bbox_min_lat = old.bbox_min_lat,
          bbox_max_lat = old.bbox_max_lat,
          bbox_min_lon = old.bbox_min_lon,
          bbox_max_lon = old.bbox_max_lon
      FROM reference.roads old
      WHERE load.osm_id = old.osm_id
        AND old.geometry IS NOT NULL
    `;
    // Detach dual-key FKs before table swap (re-attach after rename).
    await tx`ALTER TABLE IF EXISTS segment_osm_links DROP CONSTRAINT IF EXISTS segment_osm_links_osm_road_id_fkey`;
    await tx`DROP TABLE IF EXISTS reference.roads`;
    await tx`ALTER TABLE reference.roads_load RENAME TO roads`;
    await tx`ALTER INDEX reference.roads_load_name_trgm RENAME TO reference_roads_name_trgm`;
    await tx`ALTER INDEX reference.roads_load_ref_trgm RENAME TO reference_roads_ref_trgm`;
    await tx`ALTER INDEX reference.roads_load_class_idx RENAME TO reference_roads_class_idx`;
    await tx`ALTER INDEX reference.roads_load_bbox_idx RENAME TO reference_roads_bbox_idx`;
    await tx`
      ALTER TABLE segment_osm_links
      ADD CONSTRAINT segment_osm_links_osm_road_id_fkey
      FOREIGN KEY (osm_road_id) REFERENCES reference.roads (id) ON DELETE SET NULL
    `;
  });

  await sql`
    UPDATE reference.sources
    SET retrieved_at = now(), last_status = 'ok', last_error = NULL, row_count = ${rows}
    WHERE id = ${OSM_INDIA_SOURCE.id}
  `;
  return rows;
}
