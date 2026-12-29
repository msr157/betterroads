import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Platform } from 'react-native';
import * as Location from 'expo-location';
import { INDIA_STATES } from '@/indiaLocations';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { JourneyRecorder, type CollectionRecorderSnapshot } from '@/journeyRecorder';
import { AutoJourneyController, type AutoJourneyState } from '@/autoJourney';
import {
  resolveAutoJourneyToggleAction,
  shouldAutoStartAutoJourney,
} from '@/backgroundLocationPermission';
import { flushQueue as flushLegacyQueue, pendingCount as legacyPendingCount } from '@/upload';
import { collectionProfileIsCurrent, controlledCollectionIsAuthorized, flushCollectionQueue, pendingCollectionCount, uploadCollectionOrQueue } from '@/collection/queue';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { profileFor } from '@/collection/vehicleProfiles';
import type { CollectionMode, VehicleType } from '@/types';
import { getDeviceUuid } from '@/deviceId';
import { GOOGLE_AUTH_ENABLED, GOOGLE_WEB_CLIENT_ID } from '@/config';
import {
  enterBetterRoads,
  exchangeGoogleToken,
  restoreUser,
  verifyEmailOtp,
  type UserProfile,
} from '@/auth';

// UI Components
import { SplashView } from '@/components/SplashView';
import { OnboardingView } from '@/components/OnboardingView';
import { JourneyDashboard } from '@/components/JourneyDashboard';
import { ProfileEditor } from '@/components/ProfileEditor';
import { FeedbackModal } from '@/components/FeedbackModal';
import { BackgroundLocationDisclosureModal } from '@/components/BackgroundLocationDisclosureModal';

if (GOOGLE_AUTH_ENABLED) {
  GoogleSignin.configure({
    webClientId: GOOGLE_WEB_CLIENT_ID,
    offlineAccess: true,
    scopes: ['profile', 'email'],
  });
}

type Phase = 'idle' | 'recording' | 'uploading';

async function detectUserLocation(): Promise<{
  stateCode: string | null;
  cityName: string | null;
}> {
  const timeoutPromise = new Promise<{ stateCode: null; cityName: null }>((resolve) =>
    setTimeout(() => resolve({ stateCode: null, cityName: null }), 2500)
  );

  const detectPromise = (async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return { stateCode: null, cityName: null };
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const geo = await Location.reverseGeocodeAsync({
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
      });
      if (!geo || geo.length === 0) return { stateCode: null, cityName: null };
      const first = geo[0];
      if (!first) return { stateCode: null, cityName: null };
      const regionName = (first.region || first.subregion || '').trim();
      const cityName = (
        first.city ||
        first.subregion ||
        first.district ||
        ''
      ).trim() || null;

      const allStates = INDIA_STATES;
      const matchedState = allStates.find(
        (s) =>
          s.name.toLowerCase() === regionName.toLowerCase() ||
          s.isoCode.toLowerCase() === regionName.toLowerCase() ||
          (regionName.length > 3 &&
            s.name.toLowerCase().includes(regionName.toLowerCase())),
      );

      const stateCode = matchedState?.isoCode || null;
      return { stateCode, cityName };
    } catch {
      return { stateCode: null, cityName: null };
    }
  })();

  return Promise.race([detectPromise, timeoutPromise]);
}

export default function App() {
  const [phase, setPhase] = useState<Phase>('idle');
  const [vehicle, setVehicle] = useState<VehicleType>('CAR');
  const [collectionMode, setCollectionMode] = useState<CollectionMode>('STANDARD');
  const [installationId, setInstallationId] = useState('');
  const [snap, setSnap] = useState<CollectionRecorderSnapshot | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(0);
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [isInitialSetup, setIsInitialSetup] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [autoJourneyState, setAutoJourneyState] = useState<AutoJourneyState>('idle');
  const [autoJourneyEnabled, setAutoJourneyEnabled] = useState(false);
  const [autoJourneyEpoch, setAutoJourneyEpoch] = useState(0);
  const [bgDisclosureVisible, setBgDisclosureVisible] = useState(false);
  const [bgDisclosureBusy, setBgDisclosureBusy] = useState(false);
  const initialProfile = profileFor('CAR');
  const [vehicleSubtype, setVehicleSubtype] = useState(initialProfile.subtypes[0]!);
  const [mountPosition, setMountPosition] = useState(initialProfile.mountPositions[0]!);
  const [vehicleMetadata, setVehicleMetadata] = useState<Record<string, string | number | boolean | null>>(
    defaultVehicleMetadata('CAR'),
  );

  const recorderRef = useRef<JourneyRecorder | null>(null);
  const journeyBusy = useRef(false);
  const autoControllerRef = useRef<AutoJourneyController | null>(null);
  // Keep a live ref to the current vehicle config so the auto-controller can
  // pick it up without requiring a new instance each time the user changes settings.
  const vehicleConfigRef = useRef({ vehicle, vehicleSubtype, mountPosition, vehicleMetadata, collectionMode });
  useEffect(() => {
    vehicleConfigRef.current = { vehicle, vehicleSubtype, mountPosition, vehicleMetadata, collectionMode };
  }, [vehicle, vehicleSubtype, mountPosition, vehicleMetadata, collectionMode]);

  // Restore existing session and flush offline queue on launch
  useEffect(() => {
    void (async () => {
      try {
        setInstallationId(await getDeviceUuid());
        const restored = await restoreUser();
        setUser(restored);
        if (Platform.OS !== 'web') {
          const recovered = await JourneyRecorder.recover();
          if (recovered) {
            recorderRef.current = recovered;
            const config = recovered.startConfig;
            setVehicle(config.vehicleClass);
            setCollectionMode(config.mode);
            setVehicleSubtype(config.vehicleSubtype);
            setVehicleMetadata(config.vehicleMetadata);
            setMountPosition(config.mountPosition);
            setSnap(recovered.snapshot());
            setPhase('recording');
            setMessage(recovered.recordingNotice() ?? 'Your journey is still recording.');
          }
          if (restored) {
            await flushLegacyQueue();
            await flushCollectionQueue();
          }
          setPending((await legacyPendingCount()) + pendingCollectionCount());
        }
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'Could not restore saved recording.');
      } finally {
        setTimeout(() => setBooting(false), 500);
      }
    })();
  }, []);

  // Auto-journey is strictly opt-in (AsyncStorage + existing background location consent).
  // Never trigger OS background location prompts automatically on screen load.
  useEffect(() => {
    const prev = autoControllerRef.current;
    if (prev) { void prev.destroy(); autoControllerRef.current = null; }

    if (!user) { setAutoJourneyState('idle'); return; }

    let cancelled = false;
    void (async () => {
      const stored = await AsyncStorage.getItem('betterroads_auto_journey_enabled');
      const hasBgPerm = await JourneyRecorder.hasAutoJourneyPermissions();
      const canStart = shouldAutoStartAutoJourney(stored, hasBgPerm);

      if (cancelled || !canStart) {
        if (!cancelled && stored === '1' && !hasBgPerm) {
          void AsyncStorage.setItem('betterroads_auto_journey_enabled', '0');
          setAutoJourneyEnabled(false);
        }
        setAutoJourneyState('idle');
        return;
      }

      const controller = new AutoJourneyController({
        getConfig: () => {
          const cfg = vehicleConfigRef.current;
          return {
            mode: 'STANDARD',
            vehicleClass: cfg.vehicle,
            vehicleSubtype: cfg.vehicleSubtype,
            vehicleMetadata: cfg.vehicleMetadata,
            mountPosition: cfg.mountPosition,
          };
        },
        onStateChange: (state) => setAutoJourneyState(state),
        onStarted: () => {
          const recorder = autoControllerRef.current?.getRecorder() ?? null;
          recorderRef.current = recorder;
          if (recorder) setSnap({ ...recorder.snapshot() });
          setPhase('recording');
        },
        onStopped: (result) => {
          recorderRef.current = null;
          setSnap(null);
          setPhase('idle');
          if (result === 'uploaded') {
            setMessage('Auto-journey uploaded — thanks for contributing!');
          } else if (result === 'queued') {
            setMessage('Auto-journey saved — will upload when connected.');
          } else if (result === 'too-short') {
            setMessage('Auto-journey was too short for upload. Saved recording kept until you discard it.');
            promptDiscardSavedJournal();
          } else if (result === 'rejected') {
            setMessage('Auto-journey was rejected by server (schema issue).');
          }
        },
        onError: (msg) => setMessage(msg),
        onPendingCountChanged: () => {
          void (async () => {
            setPending((await legacyPendingCount()) + pendingCollectionCount());
          })();
        },
      });

      autoControllerRef.current = controller;
      await controller.start();
    })();

    return () => {
      cancelled = true;
      void autoControllerRef.current?.destroy();
      autoControllerRef.current = null;
    };
  }, [user, autoJourneyEpoch]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    void (async () => {
      const value = await AsyncStorage.getItem('betterroads_auto_journey_enabled');
      const hasBgPerm = await JourneyRecorder.hasAutoJourneyPermissions();
      setAutoJourneyEnabled(shouldAutoStartAutoJourney(value, hasBgPerm));
    })();
  }, []);

  // Auto-flush pending collections on foregrounding or periodically if pending > 0
  useEffect(() => {
    if (!user || phase !== 'idle') return;

    const tryAutoFlush = async () => {
      const total = (await legacyPendingCount()) + pendingCollectionCount();
      if (total === 0) {
        setPending(0);
        return;
      }
      try {
        await flushLegacyQueue();
        const remColl = await flushCollectionQueue();
        const remLeg = await legacyPendingCount();
        const rem = remColl + remLeg;
        setPending(rem);
        if (rem === 0 && total > 0) {
          setMessage('Queued road evidence uploaded successfully.');
        }
      } catch {}
    };

    if (pending > 0) {
      void tryAutoFlush();
    }

    const interval = pending > 0 ? setInterval(() => {
      if (AppState.currentState === 'active' && phase === 'idle') {
        void tryAutoFlush();
      }
    }, 25000) : null;

    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && phase === 'idle') {
        void tryAutoFlush();
      }
    });

    return () => {
      if (interval) clearInterval(interval);
      subscription.remove();
    };
  }, [user, phase, pending]);

  // Poll snapshot during active journey recording
  useEffect(() => {
    if (phase !== 'recording') return;
    const id = setInterval(() => {
      if (AppState.currentState !== 'active' || journeyBusy.current) return;
      const recorder = recorderRef.current;
      if (!recorder) return;
      void recorder.syncNative().then(() => {
        if (recorderRef.current !== recorder) return;
        setSnap({ ...recorder.snapshot() });
        setMessage(recorder.recordingNotice());
      }).catch((error: unknown) => setMessage(error instanceof Error ? error.message : 'Cannot read recording status.'));
    }, 1000);
    return () => clearInterval(id);
  }, [phase]);

  const handleGoogleLogin = useCallback(async () => {
    try {
      setAuthError(null);
      setAuthLoading(true);
      const detected = await detectUserLocation();
      await GoogleSignin.hasPlayServices();
      const response = await GoogleSignin.signIn();
      if (response.type === 'success') {
        const idToken = response.data.idToken;
        if (!idToken) throw new Error('Google did not return an ID token.');
        const { user: profile, isNewUser } = await exchangeGoogleToken(idToken);

        if (isNewUser) {
          let initialCity = profile.city;
          if (detected.cityName && detected.stateCode) {
            initialCity = `${detected.cityName}, ${detected.stateCode}`;
          } else if (detected.stateCode) {
            initialCity = `, ${detected.stateCode}`;
          }

          const draftProfile: UserProfile = {
            ...profile,
            city: initialCity || profile.city,
          };

          setUser(draftProfile);
          setIsInitialSetup(false);
          setEditingProfile(false);
        } else {
          // Returning contributor: keep their existing identity & profile data
          setUser(profile);
          setIsInitialSetup(false);
          setEditingProfile(false);
        }

        await flushLegacyQueue();
        await flushCollectionQueue();
        setPending((await legacyPendingCount()) + pendingCollectionCount());
      }
    } catch (e: any) {
      if (e.code !== 'SIGN_IN_CANCELLED') {
        setAuthError(e.message || 'Google sign-in failed.');
      }
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const handleEmailLogin = useCallback(async (email: string, otp: string) => {
    try {
      setAuthError(null);
      setAuthLoading(true);
      const detected = await detectUserLocation();
      const { user: profile, isNewUser } = await verifyEmailOtp(email, otp);

      if (isNewUser) {
        let initialCity = profile.city;
        if (detected.cityName && detected.stateCode) {
          initialCity = `${detected.cityName}, ${detected.stateCode}`;
        } else if (detected.stateCode) {
          initialCity = `, ${detected.stateCode}`;
        }

        const draftProfile: UserProfile = {
          ...profile,
          city: initialCity || profile.city,
        };

        setUser(draftProfile);
        setIsInitialSetup(false);
        setEditingProfile(false);
      } else {
        setUser(profile);
        setIsInitialSetup(false);
        setEditingProfile(false);
      }

      await flushLegacyQueue();
      await flushCollectionQueue();
      setPending((await legacyPendingCount()) + pendingCollectionCount());
    } catch (e: any) {
      setAuthError(e.message || 'Email verification failed.');
      throw e;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const handleFlushPending = useCallback(async () => {
    setMessage('Uploading pending road evidence...');
    try {
      await flushLegacyQueue();
      const remainingCollection = await flushCollectionQueue();
      const remainingLegacy = await legacyPendingCount();
      const totalRemaining = remainingCollection + remainingLegacy;
      setPending(totalRemaining);
      if (totalRemaining === 0) {
        setMessage('All pending evidence uploaded successfully!');
      } else {
        setMessage(`${totalRemaining} upload(s) still queued.`);
      }
    } catch {
      setMessage('Could not upload pending evidence. Check connection.');
    }
  }, []);

  const handleEnter = useCallback(async () => {
    try {
      setAuthError(null);
      setAuthLoading(true);

      // 1. Detect location on 3rd onboarding step to autofill draft profile
      const detected = await detectUserLocation();

      // 2. Create / restore contributor guest session
      const profile = await enterBetterRoads();

      // 3. Pre-populate detected location into draft profile
      let initialCity = profile.city;
      if (detected.cityName && detected.stateCode) {
        initialCity = `${detected.cityName}, ${detected.stateCode}`;
      } else if (detected.stateCode) {
        initialCity = `, ${detected.stateCode}`;
      }

      const draftProfile: UserProfile = {
        ...profile,
        city: initialCity || profile.city,
      };

      setUser(draftProfile);
      setIsInitialSetup(false);
      setEditingProfile(false);
      await flushLegacyQueue();
      await flushCollectionQueue();
      setPending((await legacyPendingCount()) + pendingCollectionCount());
    } catch (e) {
      setAuthError(
        e instanceof Error ? e.message : 'Could not enter BetterRoads.',
      );
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const startJourney = useCallback(async () => {
    if (journeyBusy.current || recorderRef.current) return;
    journeyBusy.current = true;
    try {
      setMessage(null);
      // Pause auto-journey so it doesn't interfere with the manual recording.
      autoControllerRef.current?.pause();
      const profile = profileFor(vehicle);
      if (!(await collectionProfileIsCurrent(vehicle, profile.profileVersion))) {
        setMessage('This vehicle collection profile has changed. Update the app before recording.');
        autoControllerRef.current?.resume();
        return;
      }
      const hasPermission = await JourneyRecorder.requestForegroundPermissions();
      if (!hasPermission) {
        setMessage('Location and notification permissions are required to record a journey safely.');
        autoControllerRef.current?.resume();
        return;
      }
      const recorder = new JourneyRecorder({
        mode: 'STANDARD',
        vehicleClass: vehicle,
        vehicleSubtype,
        vehicleMetadata,
        mountPosition,
      });
      recorderRef.current = recorder;
      await recorder.start();
      setSnap(null);
      setPhase('recording');
    } catch (error) {
      recorderRef.current = null;
      autoControllerRef.current?.resume();
      const text = error instanceof Error ? error.message : 'Could not start recording.';
      setMessage(text);
      if (/saved journey|Finish the saved/i.test(text)) promptDiscardSavedJournal();
    } finally { journeyBusy.current = false; }
  }, [collectionMode, mountPosition, vehicle, vehicleMetadata, vehicleSubtype]);

  const stopJourney = useCallback(async () => {
    if (autoJourneyState === 'recording' || autoJourneyState === 'stopping') {
      if (journeyBusy.current) return;
      journeyBusy.current = true;
      try {
        setPhase('uploading');
        await autoControllerRef.current?.stop();
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'Could not stop auto-journey.');
      } finally {
        journeyBusy.current = false;
      }
      return;
    }

    const recorder = recorderRef.current;
    if (!recorder || journeyBusy.current) return;
    journeyBusy.current = true;
    try {
      setPhase('uploading');

      const prepared = await recorder.stop();
      if (!prepared) {
        // Clear the in-memory ref so Start is not blocked; journal stays on disk until discard confirm.
        recorderRef.current = null;
        setMessage('Journey did not meet GPS, distance or movement requirements. Discard the saved recording, or keep it for support.');
        setPhase('idle');
        promptDiscardSavedJournal(recorder);
        return;
      }

      // Canonical public-map path: collection v3 only. Server materializes
      // STANDARD/RECEIVED sessions into journeys. Legacy traveldata queue is drain-only.
      const result = await uploadCollectionOrQueue(prepared, () => recorder.acknowledgeSaved());
      recorderRef.current = null;
      setPending((await legacyPendingCount()) + pendingCollectionCount());

      if (result === 'auth-expired') {
        setMessage(
          'Your session expired. The journey is saved; sign in again to upload it.',
        );
        setUser(null);
      } else if (result === 'rejected') {
        setMessage(
          'The server rejected this journey. A local copy was kept for support.',
        );
      } else if (result === 'quarantined') {
        setMessage('Journey received for diagnostics; it may not affect public scores yet.');
      } else if (result === 'uploaded') {
        setMessage(
          `Journey uploaded — ${prepared.payload.featureWindows.length} sensor windows. Public map updates when accepted.`,
        );
      } else {
        setMessage(
          'Journey saved on device — auto-uploading in background.',
        );
        // Drain collection queue + any leftover legacy traveldata files.
        setTimeout(() => {
          void (async () => {
            try {
              await flushLegacyQueue();
              const remColl = await flushCollectionQueue();
              const remLeg = await legacyPendingCount();
              const rem = remColl + remLeg;
              setPending(rem);
              if (rem === 0) setMessage('Queued road evidence uploaded successfully.');
            } catch {}
          })();
        }, 1000);
      }

      setPhase('idle');
      // Resume auto-journey watcher after manual journey ends.
      autoControllerRef.current?.resume();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save journey. Tap Stop to retry.');
      setPhase('recording');
    } finally { journeyBusy.current = false; }
  }, [autoJourneyState]);

  const handleToggleAutoJourney = useCallback(async (enabled: boolean) => {
    const hasBgPerm = await JourneyRecorder.hasAutoJourneyPermissions();
    const action = resolveAutoJourneyToggleAction(enabled, hasBgPerm);
    if (action === 'disable') {
      setAutoJourneyEnabled(false);
      void AsyncStorage.setItem('betterroads_auto_journey_enabled', '0');
      setAutoJourneyEpoch((value) => value + 1);
      return;
    }
    if (action === 'enable_directly') {
      setAutoJourneyEnabled(true);
      void AsyncStorage.setItem('betterroads_auto_journey_enabled', '1');
      setAutoJourneyEpoch((value) => value + 1);
      return;
    }
    // Show standalone Prominent Disclosure modal BEFORE triggering OS background location prompt
    setBgDisclosureVisible(true);
  }, []);

  const handleContinueBackgroundDisclosure = useCallback(async () => {
    if (bgDisclosureBusy) return;
    setBgDisclosureBusy(true);
    try {
      const granted = await JourneyRecorder.requestBackgroundLocationAfterDisclosure();
      setBgDisclosureVisible(false);
      if (granted) {
        await AsyncStorage.setItem('betterroads_auto_journey_enabled', '1');
        setAutoJourneyEnabled(true);
        setAutoJourneyEpoch((value) => value + 1);
        setMessage('Autopilot enabled — BetterRoads will detect rides automatically.');
      } else {
        await AsyncStorage.setItem('betterroads_auto_journey_enabled', '0');
        setAutoJourneyEnabled(false);
        setMessage('Background location ("Allow all the time") was not granted. Autopilot remains off; you can still record manually with Start Journey.');
      }
    } finally {
      setBgDisclosureBusy(false);
    }
  }, [bgDisclosureBusy]);

  const handleDeclineBackgroundDisclosure = useCallback(() => {
    if (bgDisclosureBusy) return;
    setBgDisclosureVisible(false);
    setAutoJourneyEnabled(false);
    void AsyncStorage.setItem('betterroads_auto_journey_enabled', '0');
  }, [bgDisclosureBusy]);

  // 1. Splash Screen
  if (booting) {
    return <SplashView statusText="Connecting..." />;
  }

  // 2. Onboarding Screen (if user is not signed in)
  if (!user) {
    return (
      <OnboardingView
        onEnter={() => void handleEnter()}
        onGoogleLogin={() => void handleGoogleLogin()}
        onEmailLogin={handleEmailLogin}
        googleAuthEnabled={GOOGLE_AUTH_ENABLED}
        loading={authLoading}
        error={authError}
      />
    );
  }

  // 3. Profile Editor Screen (opened immediately after onboarding or manually via profile pill)
  if (editingProfile) {
    return (
      <ProfileEditor
        user={user}
        isInitialSetup={isInitialSetup}
        onSaved={(next) => {
          setUser(next);
          setEditingProfile(false);
          setIsInitialSetup(false);
        }}
        onDeleted={() => {
          setUser(null);
          setEditingProfile(false);
          setIsInitialSetup(false);
        }}
        onCancel={() => {
          setEditingProfile(false);
          setIsInitialSetup(false);
        }}
        onLogout={() => {
          setUser(null);
          setEditingProfile(false);
          setIsInitialSetup(false);
        }}
      />
    );
  }

  // 4. Main Journey Recording Dashboard
  return (
    <>
      <JourneyDashboard
        user={user}
        vehicle={vehicle}
        onSelectVehicle={(next) => {
          const profile = profileFor(next);
          setVehicle(next);
          setVehicleSubtype(profile.subtypes[0] ?? 'OTHER');
          setMountPosition(profile.mountPositions[0] ?? '');
          setVehicleMetadata(defaultVehicleMetadata(next));
          setCollectionMode('STANDARD');
        }}
        collectionMode={collectionMode}
        onSelectCollectionMode={setCollectionMode}
        installationId={installationId}
        vehicleSubtype={vehicleSubtype}
        onSelectVehicleSubtype={setVehicleSubtype}
        mountPosition={mountPosition}
        onSelectMountPosition={setMountPosition}
        recording={phase === 'recording'}
        uploading={phase === 'uploading'}
        snapshot={snap}
        pendingCount={pending}
        message={message}
        autoJourneyActive={autoJourneyState === 'recording' || autoJourneyState === 'stopping'}
        autoJourneyEnabled={autoJourneyEnabled}
        onToggleAutoJourney={(enabled) => void handleToggleAutoJourney(enabled)}
        onStartJourney={() => void startJourney()}
        onStopJourney={() => void stopJourney()}
        onFlushPending={() => void handleFlushPending()}
        onMarkRoadFeature={() => {
          void recorderRef.current?.markRoadFeature().then((saved) => {
            if (saved) setMessage('Research marker saved. Use markers only as a passenger or research operator.');
          }).catch((error: unknown) => setMessage(error instanceof Error ? error.message : 'Could not save marker.'));
        }}
        onOpenProfile={() => {
          setIsInitialSetup(false);
          setEditingProfile(true);
        }}
        onOpenFeedback={() => setFeedbackOpen(true)}
      />

      <FeedbackModal
        visible={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        user={user}
      />

      <BackgroundLocationDisclosureModal
        visible={bgDisclosureVisible}
        busy={bgDisclosureBusy}
        onContinue={() => void handleContinueBackgroundDisclosure()}
        onDecline={handleDeclineBackgroundDisclosure}
      />
    </>
  );
}

function defaultVehicleMetadata(vehicle: VehicleType): Record<string, string> {
  if (vehicle === 'CAR') return { vehicleAgeBand: 'UNKNOWN' };
  if (vehicle === 'BIKE' || vehicle === 'AUTO_RICKSHAW') return { powertrain: 'UNKNOWN' };
  if (vehicle === 'BUS' || vehicle === 'TRUCK') return { loadBand: 'UNKNOWN' };
  return {};
}

/** Native journals are only wiped after the user confirms — never on a silent too-short path. */
function promptDiscardSavedJournal(recorder?: JourneyRecorder | null): void {
  Alert.alert(
    'Discard saved recording?',
    'This journey did not meet upload requirements. Discard the on-device recording, or keep it so support can recover it.',
    [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              if (recorder) await recorder.acknowledgeSaved();
              else {
                const recovered = await JourneyRecorder.recover();
                if (recovered) await recovered.acknowledgeSaved();
              }
            } catch {
              /* journal may already be gone */
            }
          })();
        },
      },
    ],
  );
}
