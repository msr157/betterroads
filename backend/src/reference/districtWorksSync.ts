import { createHash } from 'node:crypto';
import postgres from 'postgres';
import { PMGSY_WORKS_SOURCE } from './disclaimer.js';
import { BASELINE_DISTRICT_WORKS, type DistrictWorkItem } from './districtWorksData.js';

const MIN_DISTRICT_WORKS = 30;

export interface DistrictWorksSyncResult {
  ok: boolean;
  rowsWritten: number;
  error: string | null;
  sourceUrl: string;
}

export function parseDistrictWorks(text: string): DistrictWorkItem[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return [];

  const items: DistrictWorkItem[] = [];
  const header = lines[0].toLowerCase();
  const isCsv = header.includes(',') || header.includes('\t');
  const delimiter = header.includes('\t') ? '\t' : ',';

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(delimiter).map((c) => c.replace(/^["']|["']$/g, '').trim());
    if (cols.length < 4) continue;

    // Expected format: state, district, scheme, road_count, length_km, expenditure, [lgd_code]
    const stateUt = cols[0];
    const districtName = cols[1];
    const scheme = cols[2] || 'PMGSY';
    const roadCount = Number(cols[3]) || 0;
    const lengthKm = Number(cols[4]) || 0;
    const expenditure = cols[5] ? Number(cols[5]) : undefined;
    const districtLgdCode = cols[6] ? Number(cols[6]) : undefined;

    if (!stateUt || !districtName) continue;

    const id = `pmgsy-${stateUt.toLowerCase().replace(/\s+/g, '-')}-${districtName.toLowerCase().replace(/\s+/g, '-')}-${scheme.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
    items.push({
      id,
      districtLgdCode: Number.isFinite(districtLgdCode) ? districtLgdCode : undefined,
      stateUt,
      districtName,
      scheme,
      roadCount,
      lengthKm,
      expenditure: Number.isFinite(expenditure) ? expenditure : undefined,
      sourceUrl: PMGSY_WORKS_SOURCE.url,
      asOf: PMGSY_WORKS_SOURCE.asOf,
    });
  }

  return items;
}

export async function syncDistrictWorks(
  databaseUrl: string,
  options: { dataUrl?: string; items?: DistrictWorkItem[] } = {},
): Promise<DistrictWorksSyncResult> {
  const sql = postgres(databaseUrl, { max: 1 });
  const started = new Date();
  let error: string | null = null;
  let rowsWritten = 0;

  try {
    await upsertSource(sql);

    let worksToInsert = options.items ?? [];
    const dataUrl = options.dataUrl || process.env.PMGSY_DATA_URL;

    if (worksToInsert.length === 0 && dataUrl) {
      try {
        const response = await fetch(dataUrl, {
          headers: { 'user-agent': 'BetterRoads-pmgsy-sync/1.0' },
          signal: AbortSignal.timeout(60_000),
        });
        if (response.ok) {
          const text = await response.text();
          const parsed = parseDistrictWorks(text);
          if (parsed.length >= MIN_DISTRICT_WORKS) {
            worksToInsert = parsed;
          } else {
            error = `Parsed ${parsed.length} PMGSY district rows, below ${MIN_DISTRICT_WORKS}. Previous rows kept.`;
          }
        } else {
          error = `PMGSY source responded ${response.status}. Previous rows kept.`;
        }
      } catch (fetchErr) {
        error = `PMGSY download failed: ${fetchErr instanceof Error ? fetchErr.message : String(fetchErr)}. Previous rows kept.`;
      }
    }

    if (worksToInsert.length === 0) {
      // Check if DB already has rows
      const existing = await sql`SELECT count(*)::int AS count FROM reference.district_road_works`;
      if ((existing[0]?.count ?? 0) >= MIN_DISTRICT_WORKS) {
        rowsWritten = existing[0].count;
      } else {
        worksToInsert = BASELINE_DISTRICT_WORKS;
        rowsWritten = await replaceDistrictWorks(sql, worksToInsert, started);
      }
    } else {
      rowsWritten = await replaceDistrictWorks(sql, worksToInsert, started);
    }

    await sql`
      INSERT INTO reference.fetch_runs (source_id, started_at, finished_at, status, rows_written, error)
      VALUES (
        ${PMGSY_WORKS_SOURCE.id},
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
      sourceUrl: PMGSY_WORKS_SOURCE.url,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, rowsWritten: 0, error: message, sourceUrl: PMGSY_WORKS_SOURCE.url };
  } finally {
    await sql.end({ timeout: 5 });
  }
}

async function upsertSource(sql: postgres.Sql) {
  await sql`
    INSERT INTO reference.sources (id, title, publisher, url, page_url, statement_as_of)
    VALUES (
      ${PMGSY_WORKS_SOURCE.id},
      ${PMGSY_WORKS_SOURCE.title},
      ${PMGSY_WORKS_SOURCE.publisher},
      ${PMGSY_WORKS_SOURCE.url},
      ${PMGSY_WORKS_SOURCE.pageUrl},
      ${PMGSY_WORKS_SOURCE.asOf}
    )
    ON CONFLICT (id) DO UPDATE SET
      title = EXCLUDED.title,
      publisher = EXCLUDED.publisher,
      url = EXCLUDED.url,
      page_url = EXCLUDED.page_url,
      statement_as_of = EXCLUDED.statement_as_of
  `;
}

async function replaceDistrictWorks(sql: postgres.Sql, works: DistrictWorkItem[], fetchedAt: Date): Promise<number> {
  const sha256 = createHash('sha256')
    .update(works.map((w) => `${w.stateUt}|${w.districtName}|${w.roadCount}|${w.lengthKm}`).join(';'))
    .digest('hex');

  const rows = works.map((w) => ({
    id: w.id,
    district_lgd_code: w.districtLgdCode ?? null,
    state_ut: w.stateUt,
    district_name: w.districtName,
    scheme: w.scheme,
    road_count: w.roadCount,
    length_km: w.lengthKm,
    expenditure: w.expenditure ?? null,
    source_url: w.sourceUrl,
    as_of: w.asOf,
    fetched_at: fetchedAt,
  }));

  await sql.begin(async (tx) => {
    await tx`DELETE FROM reference.district_road_works WHERE true`;
    for (let offset = 0; offset < rows.length; offset += 100) {
      const batch = rows.slice(offset, offset + 100);
      await tx`
        INSERT INTO reference.district_road_works ${tx(
          batch,
          'id',
          'district_lgd_code',
          'state_ut',
          'district_name',
          'scheme',
          'road_count',
          'length_km',
          'expenditure',
          'source_url',
          'as_of',
          'fetched_at',
        )}
      `;
    }

    await tx`
      UPDATE reference.sources
      SET retrieved_at = ${fetchedAt},
          last_status = 'ok',
          last_error = NULL,
          row_count = ${rows.length},
          content_sha256 = ${sha256}
      WHERE id = ${PMGSY_WORKS_SOURCE.id}
    `;
  });

  return rows.length;
}
