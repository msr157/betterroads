/**
 * Public-map paint must never consume EXPERIMENT / training-only model stages.
 * Collection-v3 ML artifacts stay research-only until an approved registry stage.
 */
const BLOCKED_STAGES = new Set(['EXPERIMENT', 'TRAINING', 'DRAFT', 'REJECTED']);

/** Stages that may eventually inform public paint (still not wired for auto-paint). */
export const PUBLIC_PAINT_ELIGIBLE_STAGES = new Set([
  'SHADOW',
  'POSSIBLE_ONLY',
  'CONFIRMED_ELIGIBLE',
]);

export function assertModelMayNotPaintPublicMap(stage: string): void {
  const normalized = stage.trim().toUpperCase();
  if (BLOCKED_STAGES.has(normalized) || !PUBLIC_PAINT_ELIGIBLE_STAGES.has(normalized)) {
    throw new Error(
      `Model stage ${stage} must not paint the public map. Use research/labeling paths only until CONFIRMED_ELIGIBLE.`,
    );
  }
}

/** Convenience for callers that only need a boolean. */
export function modelStageBlockedFromPublicPaint(stage: string): boolean {
  try {
    assertModelMayNotPaintPublicMap(stage);
    return false;
  } catch {
    return true;
  }
}
