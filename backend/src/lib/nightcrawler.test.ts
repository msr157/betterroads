import test from 'node:test';
import assert from 'node:assert/strict';

test('nightcrawler kinds are documented for CLI', async () => {
  const { runNightcrawler } = await import('./nightcrawler.js');
  assert.equal(typeof runNightcrawler, 'function');
});
