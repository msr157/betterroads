import test from 'node:test';
import assert from 'node:assert/strict';
import { hashInstallSecret, installSecretsMatch } from './deviceSecret.js';

test('install secret hashing is deterministic and match-safe', () => {
  const a = hashInstallSecret('11111111-1111-1111-1111-111111111111', 'secret-a');
  const b = hashInstallSecret('11111111-1111-1111-1111-111111111111', 'secret-a');
  const c = hashInstallSecret('11111111-1111-1111-1111-111111111111', 'secret-b');
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.equal(installSecretsMatch(a, b), true);
  assert.equal(installSecretsMatch(a, c), false);
  assert.equal(installSecretsMatch(null, a), false);
});
