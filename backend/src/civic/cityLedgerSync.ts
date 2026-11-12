import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import postgres from 'postgres';
import {
  CITY_LEDGERS,
  WORK,
  addMonthsIso,
  extractLedgerBase64,
  mapLedgerStage,
  normalizeFirmName,
  roadGeometryFromEncoded,
  type CityLedgerSpec,
  type LedgerPackage,
} from './ledgerFields.js';

const PUB_BASE = process.env.S1D_PUB_BASE_URL ?? 'https://pub.s1d.me';
const BATCH = 400;

export interface CityLedgerSyncResult {
  ok: boolean;
  cities: Array<{ city: string; firms: number; contracts: number; error: string | null }>;
  error: string | null;
}

function asOfDate(meta: LedgerPackage['meta']): string {
  return meta?.as_of && /^\d{4}-\d{2}-\d{2}/.test(meta.as_of)
    ? meta.as_of.slice(0, 10)
    : new Date().toISOString().slice(0, 10);
}

function num(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() && Number.isFinite(Number(v))) return Number(v);
  return null;
}

function str(v: unknown): string {
  return typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim();
}

function isoDate(v: unknown): string | null {
  const s = str(v);
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null;
}

function jsonb(sql: postgres.Sql, value: unknown) {
  return sql`${JSON.stringify(value)}::jsonb`;
}

async function upsertSource(
  sql: postgres.Sql,
  spec: CityLedgerSpec,
  url: string,
  statementAsOf: string,
  sha: string,
  rowCount: number,
): Promise<void> {
  await sql`
    INSERT INTO reference.sources (id, title, publisher, url, page_url, statement_as_of, retrieved_at, last_status, row_count, content_sha256)
    VALUES (
      ${spec.sourceId},
      ${`${spec.city} Road Ledger`},
      ${'s1d / Sarthak Sidhant (pub.s1d.me)'},
      ${url},
      ${`${PUB_BASE}/p/${spec.slug}`},
      ${statementAsOf},
      now(),
      ${'ok'},
      ${rowCount},
      ${sha}
    )
    ON CONFLICT (id) DO UPDATE SET
      retrieved_at = now(),
      last_status = 'ok',
      last_error = null,
      row_count = EXCLUDED.row_count,
      content_sha256 = EXCLUDED.content_sha256,
      statement_as_of = EXCLUDED.statement_as_of,
      url = EXCLUDED.url
  `;
}

async function loadLedgerHtml(spec: CityLedgerSpec): Promise<{ html: string; url: string }> {
  const localDir = process.env.CITY_LEDGER_HTML_DIR?.trim();
  if (localDir) {
    const { readFile } = await import('node:fs/promises');
    const { join } = await import('node:path');
    const path = join(localDir, `${spec.slug}.html`);
    const html = await readFile(path, 'utf8');
    return { html, url: `file://${path}` };
  }
  const url = `${PUB_BASE}/p/${spec.slug}/file`;
  const res = await fetch(url, {
    headers: { 'user-agent': 'BetterRoads-city-ledger-sync/1.0', accept: 'text/html' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${spec.slug}`);
  return { html: await res.text(), url };
}

async function syncOneCity(sql: postgres.Sql, spec: CityLedgerSpec): Promise<{ firms: number; contracts: number }> {
  const { html, url } = await loadLedgerHtml(spec);
  const b64 = extractLedgerBase64(html);
  const sha = createHash('sha256').update(b64).digest('hex');
  const pack = JSON.parse(gunzipSync(Buffer.from(b64, 'base64')).toString('utf8')) as LedgerPackage;
  const works = pack.works ?? [];
  const firms = pack.firms ?? [];
  const roads = pack.roads ?? [];
  const statementAsOf = asOfDate(pack.meta);
  const fetchedAt = new Date();

  await upsertSource(sql, spec, url, statementAsOf, sha, works.length);

  const workRoad = new Map<number, (typeof roads)[number]>();
  for (const road of roads) {
    for (const wi of Array.isArray(road.w) ? road.w : []) {
      if (typeof wi === 'number' && Number.isFinite(wi)) workRoad.set(wi, road);
    }
  }

  const firmIdByIndex = new Map<number, number>();
  let firmsWritten = 0;

  for (let i = 0; i < firms.length; i++) {
    const firm = firms[i]!;
    const rawName = normalizeFirmName(str(firm[0]));
    if (!rawName) continue;
    const externalFirmId = `${spec.city.toLowerCase()}:firm:${i}`;
    const won = num(firm[3]) ?? 0;
    const revenueCr = num(firm[5]);
    const agencies = Array.isArray(firm[10]) ? firm[10] : [];
    const links = Array.isArray(firm[11]) ? firm[11] : [];
    const related = Array.isArray(firm[12]) ? firm[12] : [];
    const perf = firm[14] && typeof firm[14] === 'object' ? (firm[14] as Record<string, unknown>) : {};
    const singleBidPct =
      typeof perf.one === 'number' && typeof perf.n === 'number' && perf.n > 0 ? (perf.one / perf.n) * 100 : null;
    const medianBidRatio = typeof perf.ratio === 'number' ? perf.ratio : null;
    const debarred = links.some(
      (l) =>
        l &&
        typeof l === 'object' &&
        /debar|blacklist|insolvent|suspend/i.test(str((l as { status?: unknown }).status)),
    );
    const kind = str(firm[1]);
    const meta = { kind, links };

    const existing = await sql<{ id: number }[]>`
      SELECT id FROM contractors WHERE external_firm_id = ${externalFirmId} LIMIT 1
    `;
    let id = existing[0]?.id;
    if (id != null) {
      await sql`
        UPDATE contractors SET
          name = ${rawName},
          total_works_won = ${won},
          total_revenue_cr = ${revenueCr},
          single_bid_win_pct = ${singleBidPct},
          median_bid_ratio = ${medianBidRatio},
          associated_agencies = ${jsonb(sql, agencies)},
          directors = ${jsonb(sql, related)},
          is_debarred = ${debarred},
          source_id = ${spec.sourceId},
          ledger_city = ${spec.city},
          meta = ${jsonb(sql, meta)},
          updated_at = now()
        WHERE id = ${id}
      `;
    } else {
      const byName = await sql<{ id: number }[]>`
        SELECT id FROM contractors WHERE lower(name) = lower(${rawName}) ORDER BY id LIMIT 1
      `;
      if (byName[0]) {
        id = byName[0].id;
        await sql`
          UPDATE contractors SET
            external_firm_id = coalesce(external_firm_id, ${externalFirmId}),
            total_works_won = ${won},
            total_revenue_cr = ${revenueCr},
            single_bid_win_pct = ${singleBidPct},
            median_bid_ratio = ${medianBidRatio},
            associated_agencies = ${jsonb(sql, agencies)},
            directors = ${jsonb(sql, related)},
            is_debarred = ${debarred},
            source_id = ${spec.sourceId},
            ledger_city = ${spec.city},
            meta = ${jsonb(sql, meta)},
            updated_at = now()
          WHERE id = ${id}
        `;
      } else {
        const inserted = await sql<{ id: number }[]>`
          INSERT INTO contractors (
            name, external_firm_id, total_works_won, total_revenue_cr, single_bid_win_pct,
            median_bid_ratio, associated_agencies, directors, is_debarred, source_id, ledger_city, meta, updated_at
          ) VALUES (
            ${rawName}, ${externalFirmId}, ${won}, ${revenueCr}, ${singleBidPct},
            ${medianBidRatio}, ${jsonb(sql, agencies)}, ${jsonb(sql, related)}, ${debarred},
            ${spec.sourceId}, ${spec.city}, ${jsonb(sql, meta)}, now()
          )
          RETURNING id
        `;
        id = inserted[0]!.id;
      }
    }
    firmIdByIndex.set(i, id!);
    firmsWritten++;
    if (i > 0 && i % BATCH === 0) {
      // yield event loop for large firm lists
      await new Promise((r) => setImmediate(r));
    }
  }

  const ensureContractor = async (name: string): Promise<number> => {
    const n = normalizeFirmName(name) || 'Unknown contractor';
    const existing = await sql<{ id: number }[]>`
      SELECT id FROM contractors WHERE lower(name) = lower(${n}) ORDER BY id LIMIT 1
    `;
    if (existing[0]) return existing[0].id;
    const inserted = await sql<{ id: number }[]>`
      INSERT INTO contractors (name, source_id, ledger_city, updated_at)
      VALUES (${n}, ${spec.sourceId}, ${spec.city}, now())
      RETURNING id
    `;
    return inserted[0]!.id;
  };

  type ContractRow = {
    contractor_id: number;
    road_name: string;
    city: string;
    tender_reference: string;
    details: string | null;
    start_date: string | null;
    end_date: string | null;
    budget: number | null;
    status: string;
    guarantee_until: string | null;
    geometry: ReturnType<typeof roadGeometryFromEncoded>;
    published: boolean;
    published_at: Date | null;
    external_tender_id: string;
    agency: string | null;
    division_unit: string | null;
    work_class: string | null;
    sanctioned_estimate: number | null;
    awarded_bid: number | null;
    bids_count: number | null;
    calls_count: number | null;
    dlp_months: number | null;
    dlp_end_date: string | null;
    flags_mask: number;
    spatial_confidence: number | null;
    matched_road_name: string | null;
    ledger_city: string;
    source_id: string;
    fetched_at: Date;
    meta: { stage: string; why: unknown; seg: unknown };
  };

  const prepared: ContractRow[] = [];
  for (let i = 0; i < works.length; i++) {
    const w = works[i]!;
    const tenderId = str(w[WORK.ID]);
    if (!tenderId) continue;
    const externalTenderId = `${spec.city.toLowerCase()}:${tenderId}`;
    const firmIdx = num(w[WORK.FIRM2]);
    const firmName = str(w[WORK.FIRM]) || str(w[WORK.L1]) || 'Unknown contractor';
    const contractorId =
      firmIdx != null && firmIdx >= 0 && firmIdByIndex.has(firmIdx)
        ? firmIdByIndex.get(firmIdx)!
        : await ensureContractor(firmName);

    const road = workRoad.get(i);
    const matchedRoadName = road?.n ? str(road.n) : '';
    const roadName = matchedRoadName || str(w[WORK.TITLE]).slice(0, 200) || tenderId;
    const stage = str(w[WORK.STAGE]);
    const status = mapLedgerStage(stage);
    const months = num(w[WORK.MONTHS]);
    const done = isoDate(w[WORK.DONE]);
    const start = isoDate(w[WORK.START]) ?? isoDate(w[WORK.PUB]);
    const dlpEnd = done && months ? addMonthsIso(done, months) : null;
    const estimate = num(w[WORK.VAL]);
    const awarded = num(w[WORK.AWARD]) ?? num(w[WORK.L1V]);
    const workClass = str(w[WORK.CLS]);
    const underGuarantee =
      dlpEnd != null && dlpEnd >= new Date().toISOString().slice(0, 10) && status === 'completed';
    const finalStatus = underGuarantee ? 'under-guarantee' : status;
    const publish =
      finalStatus === 'under-guarantee' ||
      (finalStatus === 'completed' && !!matchedRoadName && /resurfacing|new or widening|flyover/i.test(workClass));

    prepared.push({
      contractor_id: contractorId,
      road_name: roadName,
      city: spec.city,
      tender_reference: tenderId,
      details: str(w[WORK.TITLE]) || null,
      start_date: start,
      end_date: done,
      budget: estimate,
      status: finalStatus,
      guarantee_until: dlpEnd,
      geometry: road ? roadGeometryFromEncoded(road.g) : null,
      published: publish,
      published_at: publish ? fetchedAt : null,
      external_tender_id: externalTenderId,
      agency: str(w[WORK.ORG]) || null,
      division_unit: str(w[WORK.UNIT]) || null,
      work_class: workClass || null,
      sanctioned_estimate: estimate,
      awarded_bid: awarded,
      bids_count: num(w[WORK.BIDS]),
      calls_count: num(w[WORK.CALLS]),
      dlp_months: months,
      dlp_end_date: dlpEnd,
      flags_mask: num(w[WORK.FLAGS]) ?? 0,
      spatial_confidence: num(w[WORK.TIER]),
      matched_road_name: matchedRoadName || null,
      ledger_city: spec.city,
      source_id: spec.sourceId,
      fetched_at: fetchedAt,
      meta: { stage, why: w[WORK.WHY], seg: w[WORK.SEG] },
    });
  }

  let contractsWritten = 0;
  for (let offset = 0; offset < prepared.length; offset += 100) {
    const batch = prepared.slice(offset, offset + 100);
    for (const row of batch) {
      await sql`
        INSERT INTO road_contracts (
          contractor_id, road_name, city, tender_reference, details,
          start_date, end_date, budget, status, guarantee_until, geometry,
          published, published_at, external_tender_id, agency, division_unit, work_class,
          sanctioned_estimate, awarded_bid, bids_count, calls_count, dlp_months, dlp_end_date,
          flags_mask, spatial_confidence, matched_road_name, ledger_city, source_id, fetched_at, meta, updated_at
        ) VALUES (
          ${row.contractor_id}, ${row.road_name}, ${row.city}, ${row.tender_reference}, ${row.details},
          ${row.start_date}, ${row.end_date}, ${row.budget}, ${row.status}, ${row.guarantee_until},
          ${row.geometry ? jsonb(sql, row.geometry) : null},
          ${row.published}, ${row.published_at}, ${row.external_tender_id}, ${row.agency}, ${row.division_unit},
          ${row.work_class}, ${row.sanctioned_estimate}, ${row.awarded_bid}, ${row.bids_count}, ${row.calls_count},
          ${row.dlp_months}, ${row.dlp_end_date}, ${row.flags_mask}, ${row.spatial_confidence},
          ${row.matched_road_name}, ${row.ledger_city}, ${row.source_id}, ${row.fetched_at},
          ${jsonb(sql, row.meta)}, now()
        )
        ON CONFLICT (external_tender_id) WHERE external_tender_id IS NOT NULL DO UPDATE SET
          contractor_id = EXCLUDED.contractor_id,
          road_name = EXCLUDED.road_name,
          details = EXCLUDED.details,
          start_date = EXCLUDED.start_date,
          end_date = EXCLUDED.end_date,
          budget = EXCLUDED.budget,
          status = EXCLUDED.status,
          guarantee_until = EXCLUDED.guarantee_until,
          geometry = COALESCE(EXCLUDED.geometry, road_contracts.geometry),
          published = road_contracts.published OR EXCLUDED.published,
          published_at = COALESCE(road_contracts.published_at, EXCLUDED.published_at),
          agency = EXCLUDED.agency,
          division_unit = EXCLUDED.division_unit,
          work_class = EXCLUDED.work_class,
          sanctioned_estimate = EXCLUDED.sanctioned_estimate,
          awarded_bid = EXCLUDED.awarded_bid,
          bids_count = EXCLUDED.bids_count,
          calls_count = EXCLUDED.calls_count,
          dlp_months = EXCLUDED.dlp_months,
          dlp_end_date = EXCLUDED.dlp_end_date,
          flags_mask = EXCLUDED.flags_mask,
          spatial_confidence = EXCLUDED.spatial_confidence,
          matched_road_name = EXCLUDED.matched_road_name,
          ledger_city = EXCLUDED.ledger_city,
          source_id = EXCLUDED.source_id,
          fetched_at = EXCLUDED.fetched_at,
          meta = EXCLUDED.meta,
          updated_at = now()
      `;
      contractsWritten++;
    }
  }

  await sql`
    INSERT INTO reference.fetch_runs (source_id, started_at, finished_at, status, rows_written, error)
    VALUES (${spec.sourceId}, ${fetchedAt}, now(), ${'ok'}, ${contractsWritten}, ${null})
  `;

  return { firms: firmsWritten, contracts: contractsWritten };
}

export async function syncCityLedgers(
  databaseUrl: string,
  cities: readonly CityLedgerSpec[] = CITY_LEDGERS,
): Promise<CityLedgerSyncResult> {
  const sql = postgres(databaseUrl, { max: 1 });
  const results: CityLedgerSyncResult['cities'] = [];
  let fatal: string | null = null;

  try {
    for (const spec of cities) {
      try {
        const r = await syncOneCity(sql, spec);
        results.push({ city: spec.city, firms: r.firms, contracts: r.contracts, error: null });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        results.push({ city: spec.city, firms: 0, contracts: 0, error: message });
        await sql`
          INSERT INTO reference.fetch_runs (source_id, started_at, finished_at, status, rows_written, error)
          VALUES (${spec.sourceId}, now(), now(), ${'error'}, ${0}, ${message})
        `.catch(() => undefined);
      }
    }
  } catch (err) {
    fatal = err instanceof Error ? err.message : String(err);
  } finally {
    await sql.end({ timeout: 5 });
  }

  const ok = results.some((r) => r.error == null && r.contracts > 0) && fatal == null;
  return { ok, cities: results, error: fatal };
}
