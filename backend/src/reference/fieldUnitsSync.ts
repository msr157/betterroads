import { createHash } from 'node:crypto';
import { extractText } from 'unpdf';
import postgres from 'postgres';
import { NHAI_FIELD_UNITS_SOURCE } from './disclaimer.js';
import { BASELINE_FIELD_UNITS, type FieldUnitItem } from './fieldUnitsData.js';

const MIN_FIELD_UNITS = 30;

export interface FieldUnitsSyncResult {
  ok: boolean;
  rowsWritten: number;
  error: string | null;
  sourceUrl: string;
}

export function parseFieldUnitsFromText(text: string): FieldUnitItem[] {
  const units: FieldUnitItem[] = [];
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  let currentRo: FieldUnitItem | null = null;

  for (const line of lines) {
    // Detect Regional Office
    const roMatch = line.match(/(?:Regional Office|RO)[,\s-]+([A-Za-z\s]+?)(?:[,\(]|$)/i);
    if (roMatch) {
      const roName = roMatch[1].trim();
      if (roName.length >= 3 && !roName.toLowerCase().includes('page')) {
        const id = `nhai-ro-${roName.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
        currentRo = {
          id,
          agency: 'nhai',
          unitKind: 'regional_office',
          name: `RO ${roName}`,
          stateUt: 'India',
          sourceUrl: NHAI_FIELD_UNITS_SOURCE.url,
          sourceAsOf: NHAI_FIELD_UNITS_SOURCE.asOf,
        };
        units.push(currentRo);
      }
    }

    // Detect PIU
    const piuMatch = line.match(/(?:Project Implementation Unit|PIU)[,\s-]+([A-Za-z\s]+?)(?:[,\(]|$)/i);
    if (piuMatch) {
      const piuName = piuMatch[1].trim();
      if (piuName.length >= 3 && !piuName.toLowerCase().includes('page')) {
        const id = `nhai-piu-${piuName.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
        units.push({
          id,
          agency: 'nhai',
          unitKind: 'piu',
          name: `PIU ${piuName}`,
          stateUt: currentRo ? currentRo.stateUt : 'India',
          parentUnitId: currentRo?.id,
          sourceUrl: NHAI_FIELD_UNITS_SOURCE.url,
          sourceAsOf: NHAI_FIELD_UNITS_SOURCE.asOf,
        });
      }
    }
  }

  return units;
}

export async function syncFieldUnits(
  databaseUrl: string,
  options: { pdfUrl?: string; items?: FieldUnitItem[] } = {},
): Promise<FieldUnitsSyncResult> {
  const sql = postgres(databaseUrl, { max: 1 });
  const started = new Date();
  let error: string | null = null;
  let rowsWritten = 0;

  try {
    await upsertSource(sql);

    let unitsToInsert = options.items ?? [];
    const pdfUrl = options.pdfUrl || process.env.NHAI_ANNUAL_REPORT_URL;

    if (unitsToInsert.length === 0 && pdfUrl) {
      try {
        const response = await fetch(pdfUrl, {
          headers: { 'user-agent': 'BetterRoads-field-units-sync/1.0' },
          signal: AbortSignal.timeout(60_000),
        });
        if (response.ok) {
          const bytes = new Uint8Array(await response.arrayBuffer());
          const sha256 = createHash('sha256').update(bytes).digest('hex');

          // Check if hash unchanged
          const sourceRow = await sql`SELECT content_sha256 FROM reference.sources WHERE id = ${NHAI_FIELD_UNITS_SOURCE.id}`;
          if (sourceRow[0]?.content_sha256 === sha256) {
            const count = await sql`SELECT count(*)::int AS count FROM reference.field_units`;
            return {
              ok: true,
              rowsWritten: count[0]?.count ?? 0,
              error: null,
              sourceUrl: NHAI_FIELD_UNITS_SOURCE.url,
            };
          }

          const extracted = await extractText(bytes, { mergePages: true });
          const text = Array.isArray(extracted.text) ? extracted.text.join('\n') : extracted.text;
          const parsed = parseFieldUnitsFromText(text);

          if (parsed.length >= MIN_FIELD_UNITS) {
            unitsToInsert = parsed;
          } else {
            error = `Parsed ${parsed.length} field units, below ${MIN_FIELD_UNITS}. Previous rows kept.`;
          }
        } else {
          error = `NHAI source responded ${response.status}. Previous rows kept.`;
        }
      } catch (fetchErr) {
        error = `NHAI download failed: ${fetchErr instanceof Error ? fetchErr.message : String(fetchErr)}. Previous rows kept.`;
      }
    }

    if (unitsToInsert.length === 0) {
      const existing = await sql`SELECT count(*)::int AS count FROM reference.field_units`;
      if ((existing[0]?.count ?? 0) >= MIN_FIELD_UNITS) {
        rowsWritten = existing[0].count;
      } else {
        unitsToInsert = BASELINE_FIELD_UNITS;
        rowsWritten = await replaceFieldUnits(sql, unitsToInsert, started);
      }
    } else {
      rowsWritten = await replaceFieldUnits(sql, unitsToInsert, started);
    }

    await sql`
      INSERT INTO reference.fetch_runs (source_id, started_at, finished_at, status, rows_written, error)
      VALUES (
        ${NHAI_FIELD_UNITS_SOURCE.id},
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
      sourceUrl: NHAI_FIELD_UNITS_SOURCE.url,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, rowsWritten: 0, error: message, sourceUrl: NHAI_FIELD_UNITS_SOURCE.url };
  } finally {
    await sql.end({ timeout: 5 });
  }
}

async function upsertSource(sql: postgres.Sql) {
  await sql`
    INSERT INTO reference.sources (id, title, publisher, url, page_url, statement_as_of)
    VALUES (
      ${NHAI_FIELD_UNITS_SOURCE.id},
      ${NHAI_FIELD_UNITS_SOURCE.title},
      ${NHAI_FIELD_UNITS_SOURCE.publisher},
      ${NHAI_FIELD_UNITS_SOURCE.url},
      ${NHAI_FIELD_UNITS_SOURCE.pageUrl},
      ${NHAI_FIELD_UNITS_SOURCE.asOf}
    )
    ON CONFLICT (id) DO UPDATE SET
      title = EXCLUDED.title,
      publisher = EXCLUDED.publisher,
      url = EXCLUDED.url,
      page_url = EXCLUDED.page_url,
      statement_as_of = EXCLUDED.statement_as_of
  `;
}

async function replaceFieldUnits(sql: postgres.Sql, units: FieldUnitItem[], fetchedAt: Date): Promise<number> {
  const sha256 = createHash('sha256')
    .update(units.map((u) => `${u.id}|${u.name}|${u.stateUt}`).join(';'))
    .digest('hex');

  const rows = units.map((u) => ({
    id: u.id,
    agency: u.agency,
    unit_kind: u.unitKind,
    name: u.name,
    state_ut: u.stateUt,
    parent_unit_id: u.parentUnitId ?? null,
    source_url: u.sourceUrl,
    source_as_of: u.sourceAsOf,
    fetched_at: fetchedAt,
  }));

  await sql.begin(async (tx) => {
    await tx`DELETE FROM reference.field_units WHERE true`;
    for (let offset = 0; offset < rows.length; offset += 100) {
      const batch = rows.slice(offset, offset + 100);
      await tx`
        INSERT INTO reference.field_units ${tx(
          batch,
          'id',
          'agency',
          'unit_kind',
          'name',
          'state_ut',
          'parent_unit_id',
          'source_url',
          'source_as_of',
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
      WHERE id = ${NHAI_FIELD_UNITS_SOURCE.id}
    `;
  });

  return rows.length;
}
