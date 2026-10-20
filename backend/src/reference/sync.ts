import { createHash } from 'node:crypto';
import { extractText } from 'unpdf';
import postgres from 'postgres';
import { AUTHORITY_DIRECTORY } from './directory.js';
import { MORTH_NH_SOURCE } from './disclaimer.js';
import { parseHighwaySchedule, type ParsedStretch } from './parseHighwaySchedule.js';

const MIN_STRETCHES = 400;

export type SyncResult = {
  ok: boolean;
  rowsWritten: number;
  error: string | null;
  sourceUrl: string;
};

export async function syncAuthorities(databaseUrl: string): Promise<SyncResult> {
  const sql = postgres(databaseUrl, { max: 1 });
  const started = new Date();
  try {
    await upsertDirectory(sql);
    const downloaded = await downloadSchedule();
    let rowsWritten = 0;
    let error: string | null = downloaded.error;
    if (downloaded.stretches && downloaded.sha256) {
      rowsWritten = await replaceStretches(sql, downloaded.stretches, downloaded.sha256, started);
    }
    await sql`
      INSERT INTO reference.fetch_runs (source_id, started_at, finished_at, status, rows_written, error)
      VALUES (
        ${MORTH_NH_SOURCE.id},
        ${started},
        now(),
        ${error ? 'failed' : 'ok'},
        ${rowsWritten},
        ${error ?? ''}
      )
    `;
    await checkHomepages(sql);
    return { ok: !error, rowsWritten, error, sourceUrl: MORTH_NH_SOURCE.url };
  } finally {
    await sql.end({ timeout: 5 });
  }
}

async function upsertDirectory(sql: postgres.Sql) {
  await sql`
    INSERT INTO reference.sources (id, title, publisher, url, page_url, statement_as_of)
    VALUES (
      ${MORTH_NH_SOURCE.id},
      ${MORTH_NH_SOURCE.title},
      ${MORTH_NH_SOURCE.publisher},
      ${MORTH_NH_SOURCE.url},
      ${MORTH_NH_SOURCE.pageUrl},
      ${MORTH_NH_SOURCE.asOf}
    )
    ON CONFLICT (id) DO UPDATE SET
      title = EXCLUDED.title,
      publisher = EXCLUDED.publisher,
      url = EXCLUDED.url,
      page_url = EXCLUDED.page_url,
      statement_as_of = EXCLUDED.statement_as_of
  `;
  for (const entry of AUTHORITY_DIRECTORY) {
    await sql`
      INSERT INTO reference.authorities (id, name, kind, jurisdiction, website_url, role_note, state_ut)
      VALUES (
        ${entry.id}, ${entry.name}, ${entry.kind}, ${entry.jurisdiction},
        ${entry.websiteUrl}, ${entry.roleNote}, ${entry.stateUt}
      )
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        kind = EXCLUDED.kind,
        jurisdiction = EXCLUDED.jurisdiction,
        website_url = EXCLUDED.website_url,
        role_note = EXCLUDED.role_note,
        state_ut = EXCLUDED.state_ut
    `;
  }
}

async function downloadSchedule(): Promise<{ stretches: ParsedStretch[] | null; bytes: Uint8Array | null; sha256: string | null; error: string | null }> {
  try {
    const response = await fetch(MORTH_NH_SOURCE.url, {
      headers: { 'user-agent': 'BetterRoads-authority-sync/1.0' },
      signal: AbortSignal.timeout(60_000),
    });
    if (!response.ok) return { stretches: null, bytes: null, sha256: null, error: `Source responded ${response.status}. Previous rows were kept.` };
    const bytes = new Uint8Array(await response.arrayBuffer());
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    const extracted = await extractText(bytes, { mergePages: true });
    const text = Array.isArray(extracted.text) ? extracted.text.join('\n') : extracted.text;
    const stretches = parseHighwaySchedule(text);
    if (stretches.length < MIN_STRETCHES) {
      return {
        stretches: null,
        bytes: null,
        sha256: null,
        error: `Parsed ${stretches.length} stretches, below ${MIN_STRETCHES}. Previous rows were kept.`,
      };
    }
    return { stretches, bytes, sha256, error: null };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { stretches: null, bytes: null, sha256: null, error: `${message} Previous rows were kept.` };
  }
}

async function replaceStretches(sql: postgres.Sql, stretches: ParsedStretch[], sha256: string, fetchedAt: Date): Promise<number> {
  const rows = stretches.map((stretch, index) => ({
    id: createHash('sha1')
      .update([MORTH_NH_SOURCE.id, stretch.serial, stretch.nhNumber, stretch.stateUt, String(stretch.lengthKm), String(index)].join('|'))
      .digest('hex')
      .slice(0, 20),
    source_id: MORTH_NH_SOURCE.id,
    authority_id: 'morth',
    serial_no: stretch.serial,
    schedule_no: stretch.scheduleNo,
    nh_number: stretch.nhNumber,
    old_nh_number: stretch.oldNhNumber,
    description: stretch.description,
    state_ut: stretch.stateUt,
    length_km: stretch.lengthKm,
    source_url: MORTH_NH_SOURCE.url,
    source_as_of: MORTH_NH_SOURCE.asOf,
    fetched_at: fetchedAt,
  }));

  await sql.begin(async (tx) => {
    await tx`DELETE FROM reference.highway_stretches WHERE source_id = ${MORTH_NH_SOURCE.id}`;
    for (let offset = 0; offset < rows.length; offset += 100) {
      const batch = rows.slice(offset, offset + 100);
      await tx`
        INSERT INTO reference.highway_stretches ${tx(
          batch,
          'id',
          'source_id',
          'authority_id',
          'serial_no',
          'schedule_no',
          'nh_number',
          'old_nh_number',
          'description',
          'state_ut',
          'length_km',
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
      WHERE id = ${MORTH_NH_SOURCE.id}
    `;
  });
  return rows.length;
}

async function checkHomepages(sql: postgres.Sql) {
  const checkedAt = new Date();
  for (const entry of AUTHORITY_DIRECTORY) {
    let httpStatus: number | null = null;
    let finalUrl: string | null = null;
    let ok = false;
    let error: string | null = null;
    try {
      const response = await fetch(entry.websiteUrl, {
        method: 'HEAD',
        redirect: 'follow',
        headers: { 'user-agent': 'BetterRoads-authority-sync/1.0' },
        signal: AbortSignal.timeout(20_000),
      });
      httpStatus = response.status;
      finalUrl = response.url;
      ok = response.ok;
      if (!ok) error = `Homepage responded ${response.status}.`;
    } catch (cause) {
      error = cause instanceof Error ? cause.message : String(cause);
    }
    await sql`
      INSERT INTO reference.authority_checks (authority_id, checked_at, http_status, final_url, ok, error)
      VALUES (${entry.id}, ${checkedAt}, ${httpStatus}, ${finalUrl}, ${ok}, ${error})
    `;
  }
}
