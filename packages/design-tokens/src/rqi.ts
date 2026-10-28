/**
 * RQI (Road Quality Index, 0–100) color scale — CVD-validated stops.
 * Shared by website MapPage and any admin overlays that paint condition.
 */
export const RQI_STOPS = [
  { value: 0, color: '#d03b3b', label: 'Very poor' },
  { value: 35, color: '#ec835a', label: 'Poor' },
  { value: 65, color: '#fab219', label: 'Fair' },
  { value: 100, color: '#0ca30c', label: 'Good' },
] as const;

/** MapLibre `line-color` interpolate expression over RQI. */
export const rqiColorExpression = [
  'interpolate',
  ['linear'],
  ['get', 'rqi'],
  ...RQI_STOPS.flatMap((s) => [s.value, s.color]),
] as const;

export const rqiGradient = `linear-gradient(to right, ${RQI_STOPS.map(
  (s) => `${s.color} ${s.value}%`,
).join(', ')})`;

export function rqiLabel(value: number): string {
  for (let i = RQI_STOPS.length - 1; i > 0; i--) {
    if (value >= RQI_STOPS[i - 1]!.value + (RQI_STOPS[i]!.value - RQI_STOPS[i - 1]!.value) / 2) {
      return RQI_STOPS[i]!.label;
    }
  }
  return RQI_STOPS[0]!.label;
}

export const EVENT_COLOR = '#0a0a0a';
export const SPARKLINE_COLOR = '#2a78d6';
export const EVENT_TYPE_LABELS: Record<string, string> = {
  POTHOLE: 'Pothole',
  BUMP: 'Rough patch',
  SPEED_BREAKER: 'Speed breaker',
  SWERVE: 'Swerve (obstacle avoided)',
  MANUAL_REPORT: 'Citizen report',
};
