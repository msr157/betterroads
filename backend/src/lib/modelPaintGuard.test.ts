import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertModelMayNotPaintPublicMap,
  modelStageBlockedFromPublicPaint,
} from './modelPaintGuard.js';

test('EXPERIMENT models are blocked from public paint', () => {
  assert.equal(modelStageBlockedFromPublicPaint('EXPERIMENT'), true);
  assert.throws(() => assertModelMayNotPaintPublicMap('EXPERIMENT'), /must not paint/);
});

test('CONFIRMED_ELIGIBLE is allowed by the guard (still not auto-wired)', () => {
  assert.equal(modelStageBlockedFromPublicPaint('CONFIRMED_ELIGIBLE'), false);
  assert.doesNotThrow(() => assertModelMayNotPaintPublicMap('CONFIRMED_ELIGIBLE'));
});
