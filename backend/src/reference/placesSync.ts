import { createHash } from 'node:crypto';
import postgres from 'postgres';
import { LGD_INDIA_SOURCE } from './disclaimer.js';
import { ALL_SEED_PLACES, type LgdPlace } from './lgdSeedData.js';

export interface PlacesSyncResult {
  ok: boolean;
  rowsWritten: number;
  error: string | null;
  sourceUrl: string;
}

export interface SyncPlacesOptions {
  apiKey?: string;
  apiUrl?: string;
  places?: LgdPlace[];
}

export function parseLgdRecords(data: unknown): LgdPlace[] {
  if (!data || typeof data !== 'object') return [];
  const records = Array.isArray(data)
    ? data
    : Array.isArray((data as { records?: unknown[] }).records)
      ? (data as { records: unknown[] }).records
      : [];

  const places: LgdPlace[] = [];
  for (const item of records) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const codeRaw = row.district_code ?? row.lgd_code ?? row.code ?? row.DistrictCode;
    const code = Number(codeRaw);
    if (!Number.isFinite(code) || code <= 0) continue;

    const name = String(row.district_name ?? row.name ?? row.DistrictName ?? '').trim();
    if (!name) continue;

    const stateUt = String(row.state_name ?? row.state ?? row.StateName ?? row.state_ut ?? '').trim();
    const kindRaw = String(row.kind ?? row.type ?? 'district').toLowerCase();
    const kind = (['state', 'district', 'subdistrict', 'block', 'ulb'].includes(kindRaw)
      ? kindRaw
      : 'district') as LgdPlace['kind'];

    const parentId = row.parent_id ? String(row.parent_id) : undefined;
    const census2011Code = row.census_2011_code ? String(row.census_2011_code) : undefined;
    const nameLocal = row.name_local ? String(row.name_local) : undefined;

    places.push({
      id: `lgd-${kind}-${code}`,
      lgdCode: code,
      kind,
      name,
      nameLocal,
      parentId,
      stateUt: stateUt || 'India',
      census2011Code,
    });
  }
  return places;
}

export async function syncPlaces(databaseUrl: string, options: SyncPlacesOptions = {}): Promise<PlacesSyncResult> {
  const sql = postgres(databaseUrl, { max: 1 });
  const started = new Date();
  let error: string | null = null;
  let rowsWritten = 0;

  try {
    await upsertSource(sql);

    let placesToInsert = options.places ?? [];
    const apiKey = options.apiKey || process.env.DATA_GOV_IN_API_KEY;
    const apiUrl = options.apiUrl || process.env.LGD_DATA_URL;

    if (placesToInsert.length === 0 && apiUrl && apiKey) {
      try {
        const url = new URL(apiUrl);
        url.searchParams.set('api-key', apiKey);
        url.searchParams.set('format', 'json');
        if (!url.searchParams.has('limit')) url.searchParams.set('limit', '2000');

        const response = await fetch(url.toString(), {
          headers: { 'user-agent': 'BetterRoads-places-sync/1.0' },
          signal: AbortSignal.timeout(60_000),
        });
        if (response.ok) {
          const json = await response.json();
          const parsed = parseLgdRecords(json);
          if (parsed.length >= 100) {
            placesToInsert = parsed;
          }
        } else {
          error = `data.gov.in returned status ${response.status}; using baseline seed.`;
        }
      } catch (fetchErr) {
        error = `Failed to fetch from data.gov.in (${fetchErr instanceof Error ? fetchErr.message : String(fetchErr)}); using baseline seed.`;
      }
    }

    if (placesToInsert.length === 0) {
      placesToInsert = ALL_SEED_PLACES;
    }

    rowsWritten = await upsertPlaces(sql, placesToInsert, started);

    await sql`
      INSERT INTO reference.fetch_runs (source_id, started_at, finished_at, status, rows_written, error)
      VALUES (
        ${LGD_INDIA_SOURCE.id},
        ${started},
        now(),
        ${error && rowsWritten === 0 ? 'failed' : 'ok'},
        ${rowsWritten},
        ${error ?? ''}
      )
    `;

    return {
      ok: rowsWritten > 0,
      rowsWritten,
      error,
      sourceUrl: LGD_INDIA_SOURCE.url,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, rowsWritten: 0, error: message, sourceUrl: LGD_INDIA_SOURCE.url };
  } finally {
    await sql.end({ timeout: 5 });
  }
}

async function upsertSource(sql: postgres.Sql) {
  await sql`
    INSERT INTO reference.sources (id, title, publisher, url, page_url, statement_as_of)
    VALUES (
      ${LGD_INDIA_SOURCE.id},
      ${LGD_INDIA_SOURCE.title},
      ${LGD_INDIA_SOURCE.publisher},
      ${LGD_INDIA_SOURCE.url},
      ${LGD_INDIA_SOURCE.pageUrl},
      ${LGD_INDIA_SOURCE.asOf}
    )
    ON CONFLICT (id) DO UPDATE SET
      title = EXCLUDED.title,
      publisher = EXCLUDED.publisher,
      url = EXCLUDED.url,
      page_url = EXCLUDED.page_url,
      statement_as_of = EXCLUDED.statement_as_of
  `;
}

async function upsertPlaces(sql: postgres.Sql, places: LgdPlace[], fetchedAt: Date): Promise<number> {
  const sha256 = createHash('sha256')
    .update(places.map((p) => `${p.lgdCode}|${p.name}|${p.stateUt}`).join(';'))
    .digest('hex');

  const rows = places.map((place) => ({
    id: place.id,
    lgd_code: place.lgdCode,
    kind: place.kind,
    name: place.name,
    name_local: place.nameLocal ?? null,
    parent_id: place.parentId ?? null,
    state_ut: place.stateUt,
    census_2011_code: place.census2011Code ?? null,
    source_id: LGD_INDIA_SOURCE.id,
    fetched_at: fetchedAt,
  }));

  await sql.begin(async (tx) => {
    for (let offset = 0; offset < rows.length; offset += 100) {
      const batch = rows.slice(offset, offset + 100);
      await tx`
        INSERT INTO reference.places ${tx(
          batch,
          'id',
          'lgd_code',
          'kind',
          'name',
          'name_local',
          'parent_id',
          'state_ut',
          'census_2011_code',
          'source_id',
          'fetched_at',
        )}
        ON CONFLICT (lgd_code) DO UPDATE SET
          name = EXCLUDED.name,
          name_local = EXCLUDED.name_local,
          kind = EXCLUDED.kind,
          state_ut = EXCLUDED.state_ut,
          parent_id = EXCLUDED.parent_id,
          census_2011_code = EXCLUDED.census_2011_code,
          fetched_at = EXCLUDED.fetched_at
      `;
    }

    await tx`
      UPDATE reference.sources
      SET retrieved_at = ${fetchedAt},
          last_status = 'ok',
          last_error = NULL,
          row_count = (SELECT count(*)::int FROM reference.places),
          content_sha256 = ${sha256}
      WHERE id = ${LGD_INDIA_SOURCE.id}
    `;
  });

  return rows.length;
}
