/**
 * Nightcrawler / map freshness SLOs — defaults + app_settings keys.
 * Alerts and the overnight batch share these so ops can tune without redeploy.
 */
export const NIGHTCRAWLER_SLO = {
  /** Public map must see an accepted journey within this many hours. */
  mapFreshnessSlaHours: 36,
  /** Last successful Nightcrawler run must be newer than this. */
  nightcrawlerMaxAgeHours: 30,
  /** Stuck RUNNING past this many hours → nightcrawler-failed. */
  nightcrawlerStuckHours: 2,
  /** Reference (authority/OSM) sync age soft ceiling. */
  referenceSyncMaxAgeHours: 168,
} as const;

export const SLO_SETTING_KEYS = {
  mapFreshnessSlaHours: 'map_freshness_sla_hours',
  nightcrawlerMaxAgeHours: 'nightcrawler_max_age_hours',
  nightcrawlerStuckHours: 'nightcrawler_stuck_hours',
  referenceSyncMaxAgeHours: 'reference_sync_max_age_hours',
} as const;

export type NightcrawlerSloConfig = {
  mapFreshnessSlaHours: number;
  nightcrawlerMaxAgeHours: number;
  nightcrawlerStuckHours: number;
  referenceSyncMaxAgeHours: number;
};

export function defaultNightcrawlerSlo(): NightcrawlerSloConfig {
  return { ...NIGHTCRAWLER_SLO };
}

export function parseSloHours(raw: unknown, fallback: number): number {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return Math.min(720, Math.floor(raw));
  if (typeof raw === 'string') {
    const n = Number(raw);
    if (Number.isFinite(n) && n > 0) return Math.min(720, Math.floor(n));
  }
  if (raw && typeof raw === 'object' && 'hours' in raw) {
    return parseSloHours((raw as { hours: unknown }).hours, fallback);
  }
  return fallback;
}
