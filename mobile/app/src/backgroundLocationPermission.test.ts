import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BACKGROUND_LOCATION_DISCLOSURE_COPY,
  resolveAutoJourneyToggleAction,
  shouldAutoStartAutoJourney,
} from './backgroundLocationPermission';

test('prominent disclosure includes Google Play required background location phrasing', () => {
  assert.equal(
    BACKGROUND_LOCATION_DISCLOSURE_COPY.primaryStatement,
    'Better Roads collects location data to enable automated journey recording even when the app is closed or not in use.',
  );
  assert.equal(BACKGROUND_LOCATION_DISCLOSURE_COPY.continueLabel, 'Continue');
  assert.equal(BACKGROUND_LOCATION_DISCLOSURE_COPY.declineLabel, 'Not Now');
  assert.equal(BACKGROUND_LOCATION_DISCLOSURE_COPY.privacyPolicyUrl, 'https://betterroads.org/privacy');
  assert.ok(BACKGROUND_LOCATION_DISCLOSURE_COPY.details.length >= 2);
});

test('shouldAutoStartAutoJourney never starts on first launch or without background permission', () => {
  // Fresh install (null) must never auto-start or trigger an OS permission prompt
  assert.equal(shouldAutoStartAutoJourney(null, false), false);
  assert.equal(shouldAutoStartAutoJourney(null, true), false);

  // Explicitly disabled
  assert.equal(shouldAutoStartAutoJourney('0', false), false);
  assert.equal(shouldAutoStartAutoJourney('0', true), false);

  // Previously opted in, but OS background permission revoked or missing
  assert.equal(shouldAutoStartAutoJourney('1', false), false);

  // Opted in AND background permission already granted
  assert.equal(shouldAutoStartAutoJourney('1', true), true);
});

test('resolveAutoJourneyToggleAction always gates background permission behind prominent disclosure', () => {
  assert.equal(resolveAutoJourneyToggleAction(false, false), 'disable');
  assert.equal(resolveAutoJourneyToggleAction(false, true), 'disable');

  // Enabling without background permission MUST show disclosure first
  assert.equal(resolveAutoJourneyToggleAction(true, false), 'show_disclosure');

  // Enabling when background permission is already granted enables directly
  assert.equal(resolveAutoJourneyToggleAction(true, true), 'enable_directly');
});
