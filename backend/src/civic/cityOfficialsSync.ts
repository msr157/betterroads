import { createHash } from 'node:crypto';
import postgres from 'postgres';

const OFFICIALS_BASE = process.env.S1D_OFFICIALS_BASE_URL ?? 'https://cityofficials.s1d.me';
const SOURCE_ID = 's1d-city-officials';

/** Bodies we always pull officer + representative directories for (Phase 1). */
export const PRIORITY_BODIES = [
  { code: 'X-DL-MCD', city: 'Delhi', state: 'Delhi' },
  { code: '249286', city: 'Kanpur', state: 'Uttar Pradesh' },
] as const;

export interface CityOfficialsSyncResult {
  ok: boolean;
  bodiesIndexed: number;
  officialsWritten: number;
  error: string | null;
}

type BodyRow = unknown[];

function str(v: unknown): string {
  return typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim();
}

function jsonb(sql: postgres.Sql, value: unknown) {
  return sql`${JSON.stringify(value)}::jsonb`;
}

function parseBodies(data: unknown): Array<{ code: string; name: string; state: string; kind: string }> {
  if (!Array.isArray(data)) return [];
  const out: Array<{ code: string; name: string; state: string; kind: string }> = [];
  for (const row of data as BodyRow[]) {
    if (!Array.isArray(row) || row.length < 3) continue;
    const code = str(row[0]);
    const name = str(row[1]);
    const state = str(row[2]);
    if (!code || !name) continue;
    out.push({ code, name, state, kind: str(row[14]) || 'ULB' });
  }
  return out;
}

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, {
    headers: { 'user-agent': 'BetterRoads-city-officials-sync/1.0', accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

export async function syncCityOfficials(databaseUrl: string): Promise<CityOfficialsSyncResult> {
  const sql = postgres(databaseUrl, { max: 1 });
  const started = new Date();
  let bodiesIndexed = 0;
  let officialsWritten = 0;
  let error: string | null = null;

  try {
    const bodiesUrl = `${OFFICIALS_BASE}/data/bodies.json`;
    const bodiesRaw = await fetchJson(bodiesUrl);
    const bodies = parseBodies(bodiesRaw);
    bodiesIndexed = bodies.length;
    const sha = createHash('sha256').update(JSON.stringify(bodiesRaw)).digest('hex');

    await sql`
      INSERT INTO reference.sources (id, title, publisher, url, page_url, statement_as_of, retrieved_at, last_status, row_count, content_sha256)
      VALUES (
        ${SOURCE_ID},
        ${'India City Officials'},
        ${'s1d / Sarthak Sidhant (cityofficials.s1d.me)'},
        ${bodiesUrl},
        ${OFFICIALS_BASE + '/'},
        ${new Date().toISOString().slice(0, 10)},
        now(),
        ${'ok'},
        ${bodiesIndexed},
        ${sha}
      )
      ON CONFLICT (id) DO UPDATE SET
        retrieved_at = now(),
        last_status = 'ok',
        last_error = null,
        row_count = EXCLUDED.row_count,
        content_sha256 = EXCLUDED.content_sha256
    `;

    const byCode = new Map(bodies.map((b) => [b.code, b]));
    for (const priority of PRIORITY_BODIES) {
      const body = byCode.get(priority.code) ?? {
        code: priority.code,
        name: priority.city,
        state: priority.state,
        kind: 'ULB',
      };

      // Office / engineer directory
      try {
        const o = (await fetchJson(`${OFFICIALS_BASE}/data/o/${priority.code}.json`)) as {
          rows?: unknown[][];
        };
        const rows = Array.isArray(o.rows) ? o.rows : [];
        for (let i = 0; i < rows.length; i++) {
          const row = rows[i]!;
          const office = str(row[1]) || 'Office';
          const phone = str(row[2]) || null;
          const note = [str(row[4]), str(row[5])].filter(Boolean).join(' · ') || null;
          const id = `${priority.code}:o:${i}`;
          await sql`
            INSERT INTO reference.civic_officials (
              id, local_body_code, city, state_ut, role, office_or_ward, person_name, party,
              phone, email, source_url, source_note, publish_contact, fetched_at, meta
            ) VALUES (
              ${id}, ${priority.code}, ${body.name}, ${body.state}, ${'officer'}, ${office}, ${null}, ${null},
              ${phone}, ${null}, ${`${OFFICIALS_BASE}/data/o/${priority.code}.json`}, ${note},
              ${false}, ${started}, ${jsonb(sql, { row })}
            )
            ON CONFLICT (id) DO UPDATE SET
              phone = EXCLUDED.phone,
              source_note = EXCLUDED.source_note,
              fetched_at = EXCLUDED.fetched_at,
              meta = EXCLUDED.meta
          `;
          officialsWritten++;
        }
      } catch {
        // soft: body may lack officer file
      }

      // Elected representatives — names OK to store; contacts stay unpublished
      try {
        const r = (await fetchJson(`${OFFICIALS_BASE}/data/r/${priority.code}.json`)) as {
          rows?: unknown[][];
        };
        const rows = Array.isArray(r.rows) ? r.rows : [];
        for (let i = 0; i < rows.length; i++) {
          const row = rows[i]!;
          const role = str(row[0]) || 'rep';
          const seat = str(row[1]);
          const name = str(row[3]);
          const party = str(row[4]) || null;
          const sourceNote = str(row[5]) || null;
          const sourceUrl = str(row[6]) || `${OFFICIALS_BASE}/data/r/${priority.code}.json`;
          if (!name) continue;
          const id = `${priority.code}:r:${role}:${seat || i}`;
          await sql`
            INSERT INTO reference.civic_officials (
              id, local_body_code, city, state_ut, role, office_or_ward, person_name, party,
              phone, email, source_url, source_note, publish_contact, fetched_at, meta
            ) VALUES (
              ${id}, ${priority.code}, ${body.name}, ${body.state}, ${role}, ${seat || null}, ${name}, ${party},
              ${null}, ${null}, ${sourceUrl}, ${sourceNote}, ${false}, ${started}, ${jsonb(sql, { row })}
            )
            ON CONFLICT (id) DO UPDATE SET
              person_name = EXCLUDED.person_name,
              party = EXCLUDED.party,
              source_url = EXCLUDED.source_url,
              source_note = EXCLUDED.source_note,
              fetched_at = EXCLUDED.fetched_at,
              meta = EXCLUDED.meta
          `;
          officialsWritten++;
        }
      } catch {
        // soft
      }
    }

    await sql`
      INSERT INTO reference.fetch_runs (source_id, started_at, finished_at, status, rows_written, error)
      VALUES (${SOURCE_ID}, ${started}, now(), ${'ok'}, ${officialsWritten}, ${null})
    `;
  } catch (err) {
    error = err instanceof Error ? err.message : String(err);
    await sql`
      INSERT INTO reference.fetch_runs (source_id, started_at, finished_at, status, rows_written, error)
      VALUES (${SOURCE_ID}, ${started}, now(), ${'error'}, ${0}, ${error})
    `.catch(() => undefined);
  } finally {
    await sql.end({ timeout: 5 });
  }

  return { ok: error == null && officialsWritten >= 0, bodiesIndexed, officialsWritten, error };
}
