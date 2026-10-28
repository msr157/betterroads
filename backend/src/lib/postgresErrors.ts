/**
 * Drizzle / postgres.js wrap driver errors so `code` often lives on `cause`.
 * Always unwrap before classifying unique violations or sanitizing client errors.
 */

export function postgresErrorCode(error: unknown): string | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 6 && current && typeof current === 'object'; depth++) {
    const record = current as { code?: unknown; cause?: unknown; message?: unknown };
    if (typeof record.code === 'string' && /^\d{5}$/.test(record.code)) return record.code;
    const message = typeof record.message === 'string' ? record.message : '';
    if (message.includes('23505') || /duplicate key|unique constraint/i.test(message)) return '23505';
    current = record.cause;
  }
  return undefined;
}

export function isPostgresUniqueViolation(error: unknown): boolean {
  return postgresErrorCode(error) === '23505';
}

const SQLISH =
  /failed query|insert into|select\s|update\s|delete\s|postgres|constraint|violates|23505|drizzle/i;

/**
 * Never return ORM / SQL text to API clients. Always use a fixed product message.
 */
export function toClientSafeError(_error: unknown, fallback: string): string {
  return fallback;
}

/** True when a string looks like a leaked SQL / ORM error (for smoke assertions). */
export function looksLikeSqlLeak(message: string): boolean {
  return SQLISH.test(message);
}
