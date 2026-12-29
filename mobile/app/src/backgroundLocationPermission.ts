export const BACKGROUND_LOCATION_DISCLOSURE_COPY = {
  title: 'Background Location Access',
  eyebrow: 'AUTOPILOT PERMISSION DISCLOSURE',
  primaryStatement:
    'Better Roads collects location data to enable automated journey recording even when the app is closed or not in use.',
  details: [
    'Used only when Autopilot is turned on to detect when you start riding (>8 km/h) and map road roughness while you use navigation apps (such as Google Maps) or keep your screen locked.',
    'Location and motion data are used exclusively for civic road-quality mapping and are never used for advertising.',
    'You can turn off Autopilot anytime from the dashboard, or decline and use Manual Start Journey with foreground-only location.',
  ],
  continueLabel: 'Continue',
  declineLabel: 'Not Now',
  privacyPolicyLabel: 'Privacy Policy',
  privacyPolicyUrl: 'https://betterroads.org/privacy',
} as const;

export type AutoJourneyToggleAction = 'disable' | 'enable_directly' | 'show_disclosure';

/**
 * Determines whether Autopilot can start automatically on dashboard mount.
 * Only starts when the user explicitly opted in ('1') AND background location
 * permission is already granted, ensuring no OS dialog fires on screen load.
 */
export function shouldAutoStartAutoJourney(
  storedFlag: string | null,
  hasBackgroundPermission: boolean,
): boolean {
  return storedFlag === '1' && hasBackgroundPermission;
}

/**
 * Resolves what action to take when the user toggles Autopilot in the dashboard.
 * Enabling Autopilot without background location permission MUST show the
 * prominent disclosure modal first before any OS permission prompt is triggered.
 */
export function resolveAutoJourneyToggleAction(
  nextEnabled: boolean,
  hasBackgroundPermission: boolean,
): AutoJourneyToggleAction {
  if (!nextEnabled) return 'disable';
  if (hasBackgroundPermission) return 'enable_directly';
  return 'show_disclosure';
}
