/**
 * Nightcrawler — overnight map-side batch (AI classify/rebuild + OSM dual-key
 * match + map freshness). Authority / road-network directory refresh is owned
 * by the host cron `run-authority-sync.sh` — not this image — so we never
 * duplicate or depend on tsx inside the API container.
 *
 * Idempotent: each invocation inserts a nightcrawler_runs row and finishes
 * with SUCCESS or FAILED. Steps that are unavailable in this environment are
 * recorded as skipped (not failed) so freshness still lands.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { desc, eq, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { appSettings, journeys, nightcrawlerRuns } from '../db/schema.js';
import { log } from './logger.js';
import { osmMapMatchEnabled, runOsmMapMatch } from './osmMapMatch.js';
import { defaultNightcrawlerSlo, SLO_SETTING_KEYS } from './nightcrawlerSlo.js';

/** Resolve monorepo root without import.meta (API ships as CJS bundle). */
function resolveRepoRoot(): string {
  if (process.env.BETTERROADS_ROOT) return path.resolve(process.env.BETTERROADS_ROOT);
  let dir = process.cwd();
  for (let i = 0; i < 6; i++) {
    if (fs.existsSync(path.join(dir, 'ai')) && fs.existsSync(path.join(dir, 'backend'))) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return path.resolve(process.cwd(), '..');
}

const repoRoot = resolveRepoRoot();

/** MAP_REFRESH = OSM dual-key + freshness only (mandatory daily map job). */
export type NightcrawlerKind =
  | 'FULL'
  | 'AI_REBUILD'
  | 'MAP_REFRESH'
  | 'AUTHORITY_SYNC'
  | 'FRESHNESS_CHECK';

export type NightcrawlerResult = {
  runId: number;
  kind: NightcrawlerKind;
  status: 'SUCCESS' | 'FAILED';
  stats: Record<string, unknown>;
  error: string | null;
};

async function upsertSetting(key: string, value: unknown): Promise<void> {
  const encoded = JSON.stringify(value);
  await db
    .insert(appSettings)
    .values({ key, value: encoded })
    .onConflictDoUpdate({
      target: appSettings.key,
      set: { value: encoded },
    });
}

function runOptional(
  label: string,
  command: string,
  args: string[],
  cwd: string,
  env: NodeJS.ProcessEnv,
): { ok: boolean; skipped: boolean; detail: string } {
  try {
    const result = spawnSync(command, args, {
      cwd,
      env,
      encoding: 'utf8',
      timeout: 30 * 60 * 1000,
    });
    if (result.error && (result.error as NodeJS.ErrnoException).code === 'ENOENT') {
      return { ok: true, skipped: true, detail: `${label} skipped: ${command} not found` };
    }
    if (result.status !== 0) {
      return {
        ok: false,
        skipped: false,
        detail: `${label} failed (exit ${result.status}): ${(result.stderr || result.stdout || '').slice(0, 500)}`,
      };
    }
    return { ok: true, skipped: false, detail: `${label} ok` };
  } catch (error) {
    return {
      ok: false,
      skipped: false,
      detail: `${label} exception: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export async function runNightcrawler(kind: NightcrawlerKind = 'FULL'): Promise<NightcrawlerResult> {
  const [run] = await db
    .insert(nightcrawlerRuns)
    .values({ kind, status: 'RUNNING', stats: {} })
    .returning();
  if (!run) throw new Error('Could not create nightcrawler run row.');

  const stats: Record<string, unknown> = { steps: [] as string[] };
  const steps = stats.steps as string[];
  let failed: string | null = null;

  try {
    if (kind === 'FULL' || kind === 'AI_REBUILD') {
      const aiRoot = path.join(repoRoot, 'ai');
      const ai = runOptional(
        'AI_REBUILD',
        process.env.NIGHTCRAWLER_PYTHON || 'python',
        ['-m', 'betterroads_ai', 'run-all'],
        aiRoot,
        { ...process.env },
      );
      steps.push(ai.detail);
      if (!ai.ok) failed = ai.detail;
      stats.ai = ai;
    }

    // Authority directory sync lives on the host cron (run-authority-sync.sh).
    // Inside the API image we only record the hand-off — never spawn tsx here.
    if (kind === 'AUTHORITY_SYNC') {
      steps.push(
        'AUTHORITY_SYNC deferred: use host cron /home/rogue-server/services/betterroads/authority-sync/run-authority-sync.sh',
      );
      stats.authority = { deferred: true };
    }

    if (
      !failed &&
      (kind === 'FULL' || kind === 'MAP_REFRESH' || kind === 'AUTHORITY_SYNC' || kind === 'FRESHNESS_CHECK')
    ) {
      if (osmMapMatchEnabled()) {
        try {
          const match = await runOsmMapMatch({ limit: 500 });
          stats.osmMapMatch = match;
          steps.push(
            `OSM_MAP_MATCH linked=${match.linked} considered=${match.considered} skipped=${match.skipped}`,
          );
        } catch (error) {
          const detail = error instanceof Error ? error.message : String(error);
          stats.osmMapMatchWarning = detail;
          steps.push(`OSM_MAP_MATCH soft-fail: ${detail}`);
        }
      } else {
        steps.push('OSM_MAP_MATCH skipped (OSM_MAP_MATCH_ENABLED!=true)');
      }
    }

    if (!failed && (kind === 'FULL' || kind === 'MAP_REFRESH' || kind === 'FRESHNESS_CHECK')) {
      const slo = defaultNightcrawlerSlo();
      await Promise.all([
        upsertSetting(SLO_SETTING_KEYS.mapFreshnessSlaHours, slo.mapFreshnessSlaHours),
        upsertSetting(SLO_SETTING_KEYS.nightcrawlerMaxAgeHours, slo.nightcrawlerMaxAgeHours),
        upsertSetting(SLO_SETTING_KEYS.nightcrawlerStuckHours, slo.nightcrawlerStuckHours),
        upsertSetting(SLO_SETTING_KEYS.referenceSyncMaxAgeHours, slo.referenceSyncMaxAgeHours),
      ]);

      const [latest] = await db
        .select({
          lastAcceptedAt: sql<string | null>`max(${journeys.acceptedAt})::text`,
          acceptedCount: sql<number>`count(*) filter (where ${journeys.acceptedAt} is not null)::int`,
        })
        .from(journeys);
      const freshness = {
        checkedAt: new Date().toISOString(),
        lastAcceptedAt: latest?.lastAcceptedAt ?? null,
        acceptedJourneyCount: latest?.acceptedCount ?? 0,
        runId: run.id,
        slo,
      };
      await upsertSetting('map_freshness', freshness);
      await upsertSetting('nightcrawler_last_success_at', {
        at: new Date().toISOString(),
        runId: run.id,
        kind,
      });
      stats.freshness = freshness;
      steps.push('FRESHNESS_CHECK ok');
    }

    const status = failed ? 'FAILED' : 'SUCCESS';
    await db
      .update(nightcrawlerRuns)
      .set({
        status,
        finishedAt: sql`now()`,
        stats,
        error: failed,
      })
      .where(eq(nightcrawlerRuns.id, run.id));

    log.info('NIGHTCRAWLER', `Run ${run.id} ${status}: ${steps.join(' | ')}`);
    return { runId: run.id, kind, status, stats, error: failed };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await db
      .update(nightcrawlerRuns)
      .set({
        status: 'FAILED',
        finishedAt: sql`now()`,
        stats,
        error: message,
      })
      .where(eq(nightcrawlerRuns.id, run.id));
    log.error('NIGHTCRAWLER', `Run ${run.id} failed`, error);
    return { runId: run.id, kind, status: 'FAILED', stats, error: message };
  }
}

export async function latestNightcrawlerRun() {
  const [row] = await db
    .select()
    .from(nightcrawlerRuns)
    .orderBy(desc(nightcrawlerRuns.startedAt))
    .limit(1);
  return row ?? null;
}

export async function mapFreshnessSetting(): Promise<unknown | null> {
  const [row] = await db.select().from(appSettings).where(eq(appSettings.key, 'map_freshness')).limit(1);
  if (!row?.value) return null;
  try {
    return JSON.parse(row.value) as unknown;
  } catch {
    return row.value;
  }
}
