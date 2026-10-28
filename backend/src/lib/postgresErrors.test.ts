import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isPostgresUniqueViolation,
  looksLikeSqlLeak,
  postgresErrorCode,
  toClientSafeError,
} from './postgresErrors.js';

test('postgresErrorCode unwraps Drizzle Failed query wrappers', () => {
  assert.equal(postgresErrorCode({ code: '23505' }), '23505');
  assert.equal(
    postgresErrorCode({ message: 'Failed query: insert into "users"', cause: { code: '23505' } }),
    '23505',
  );
  assert.equal(postgresErrorCode(new Error('duplicate key value violates unique constraint')), '23505');
  assert.equal(postgresErrorCode(new Error('connection reset')), undefined);
});

test('isPostgresUniqueViolation matches 23505 at any wrapper depth', () => {
  assert.equal(isPostgresUniqueViolation({ cause: { cause: { code: '23505' } } }), true);
  assert.equal(isPostgresUniqueViolation({ code: '23503' }), false);
});

test('toClientSafeError never returns SQL / ORM text', () => {
  const leaked = 'Failed query: insert into "users" ("email") values ($1)';
  const safe = toClientSafeError(new Error(leaked), 'Sign-in failed. Please try again.');
  assert.equal(safe, 'Sign-in failed. Please try again.');
  assert.equal(looksLikeSqlLeak(safe), false);
  assert.equal(looksLikeSqlLeak(leaked), true);
});
