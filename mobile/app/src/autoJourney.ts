/**
 * AutoJourney – background motion watcher that auto-starts and auto-stops
 * a JourneyRecorder based on GPS evidence alone.
 *
 * Strategy
 * --------
 * 1. After the user is signed in, we start a low-power location subscription
 *    at "Balanced" accuracy to sniff for movement.
 * 2. When the device sustains >= 3 GPS fixes over 8 km/h we auto-start
 *    a JourneyRecorder (unless one is already active).
 * 3. When the journey has been running for >= MIN_JOURNEY_MS and GPS speed
 *    drops to near-zero for TRIGGER_STOP_MS we auto-stop and queue upload.
 * 4. Safety force-stop fires after 5 hours to prevent runaway sessions.
 */

import * as Location from 'expo-location';
import { profileFor } from '@/collection/vehicleProfiles';
import { collectionProfileIsCurrent, uploadCollectionOrQueue } from '@/collection/queue';
import { uploadOrQueue } from '@/upload';
import { JourneyRecorder, type CollectionStartConfig } from '@/journeyRecorder';
import type { CollectionMode, VehicleClass } from '@/types';

// ─── Tuning knobs ────────────────────────────────────────────────────────────

const MOVING_KMH = 8;
const STOP_KMH = 3;
const FAST_FIX_THRESHOLD = 4;
/** Traffic lights / short stops must not end the journey; require ~3 min stopped. */
const TRIGGER_STOP_MS = 180_000;
const MIN_JOURNEY_MS = 60_000;
const MAX_JOURNEY_MS = 5 * 60 * 60 * 1_000;
const SNIFF_MAX_ACCURACY_M = 80;

// ─── Types ────────────────────────────────────────────────────────────────────

export type AutoJourneyState =
  | 'idle'
  | 'sniffing'
  | 'recording'
  | 'stopping'
  | 'paused';

export type AutoJourneyCallbacks = {
  onStateChange: (state: AutoJourneyState) => void;
  onStarted: () => void;
  onStopped: (result: 'uploaded' | 'queued' | 'rejected' | 'too-short' | 'error') => void;
  onError: (message: string) => void;
  getConfig: () => CollectionStartConfig;
  onPendingCountChanged: () => void;
};

// ─── Controller ──────────────────────────────────────────────────────────────

export class AutoJourneyController {
  private state: AutoJourneyState = 'idle';
  private sniffSub: Location.LocationSubscription | null = null;
  private recorder: JourneyRecorder | null = null;
  private fastFixCount = 0;
  private slowSince: number | null = null;
  private journeyStartedAt = 0;
  private forceStopTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly cb: AutoJourneyCallbacks) {}

  async start(): Promise<void> {
    if (this.state !== 'idle') return;
    this.setState('sniffing');
    await this.startSniffing();
  }

  pause(): void {
    this.stopSniffing();
    this.setState('paused');
  }

  async resume(): Promise<void> {
    if (this.state !== 'paused') return;
    this.setState('sniffing');
    await this.startSniffing();
  }

  getRecorder(): JourneyRecorder | null {
    return this.recorder;
  }

  async stop(): Promise<void> {
    if (this.recorder) {
      await this.triggerStop();
    }
  }

  async destroy(): Promise<void> {
    this.stopSniffing();
    if (this.recorder) await this.triggerStop();
    if (this.forceStopTimer) clearTimeout(this.forceStopTimer);
    this.setState('idle');
  }

  adoptRecorder(recorder: JourneyRecorder): void {
    this.recorder = recorder;
    this.journeyStartedAt = Date.now();
    this.slowSince = null;
    this.stopSniffing();
    this.setState('recording');
    this.scheduleForceStop();
  }

  releaseRecorder(): void {
    this.recorder = null;
    if (this.forceStopTimer) { clearTimeout(this.forceStopTimer); this.forceStopTimer = null; }
    this.fastFixCount = 0;
    this.slowSince = null;
    this.setState('sniffing');
    void this.startSniffing();
  }

  private setState(next: AutoJourneyState): void {
    if (this.state === next) return;
    this.state = next;
    this.cb.onStateChange(next);
  }

  private async startSniffing(): Promise<void> {
    if (this.sniffSub) return;
    try {
      if (!(await JourneyRecorder.requestPermissions())) {
        this.cb.onError('Auto-journey needs location (and notification) permission first.');
        this.setState('idle');
        return;
      }
      this.sniffSub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.Balanced, timeInterval: 3_000, distanceInterval: 20 },
        (location) => this.handleSniffFix(location),
      );
    } catch {
      this.cb.onError('Auto-journey: could not subscribe to location.');
    }
  }

  private stopSniffing(): void {
    this.sniffSub?.remove();
    this.sniffSub = null;
  }

  private handleSniffFix(location: Location.LocationObject): void {
    const { speed, accuracy } = location.coords;
    const speedKmh = Math.max(0, (speed ?? 0) * 3.6);
    if (accuracy === null || accuracy === undefined || !Number.isFinite(accuracy) || accuracy > SNIFF_MAX_ACCURACY_M) return;

    if (this.state === 'recording') {
      if (speedKmh < STOP_KMH) {
        this.slowSince ??= location.timestamp;
        const stoppedMs = location.timestamp - this.slowSince;
        const journeyDurationMs = Date.now() - this.journeyStartedAt;
        if (stoppedMs >= TRIGGER_STOP_MS && journeyDurationMs >= MIN_JOURNEY_MS) {
          void this.triggerStop();
        }
      } else {
        this.slowSince = null;
      }
      return;
    }

    if (this.state !== 'sniffing') return;

    if (speedKmh >= MOVING_KMH) {
      this.fastFixCount += 1;
      if (this.fastFixCount >= FAST_FIX_THRESHOLD) {
        void this.triggerStart();
      }
    } else {
      this.fastFixCount = Math.max(0, this.fastFixCount - 1);
    }
  }

  private async triggerStart(): Promise<void> {
    if (this.state !== 'sniffing') return;
    this.fastFixCount = 0;
    this.slowSince = null;
    const config = this.cb.getConfig();
    const profile = profileFor(config.vehicleClass);
    try {
      if (!(await collectionProfileIsCurrent(config.vehicleClass, profile.profileVersion))) return;
      const recorder = new JourneyRecorder(config);
      await recorder.start();
      this.recorder = recorder;
      this.journeyStartedAt = Date.now();
      this.setState('recording');
      this.scheduleForceStop();
      this.cb.onStarted();
    } catch (e) {
      this.cb.onError(`Auto-journey could not start: ${e instanceof Error ? e.message : 'Unknown error'}`);
    }
  }

  private async triggerStop(): Promise<void> {
    if (this.state === 'stopping') return;
    const recorder = this.recorder;
    if (!recorder) return;
    this.setState('stopping');
    if (this.forceStopTimer) { clearTimeout(this.forceStopTimer); this.forceStopTimer = null; }
    this.recorder = null;
    this.fastFixCount = 0;
    this.slowSince = null;
    try {
      const prepared = await recorder.stop();
      if (!prepared) {
        // Keep the native journal until the user confirms discard — never wipe silently.
        this.cb.onStopped('too-short');
        this.setState('sniffing');
        void this.startSniffing();
        return;
      }
      const travel = await recorder.buildTravelDataPayload(prepared.payload.sessionId);
      const result = await uploadCollectionOrQueue(prepared, () => recorder.acknowledgeSaved());
      if (travel) {
        try { await uploadOrQueue(travel); } catch { /* queued via uploadOrQueue catch path */ }
      }
      this.cb.onPendingCountChanged();
      if (result === 'uploaded') this.cb.onStopped('uploaded');
      else if (result === 'rejected') this.cb.onStopped('rejected');
      else this.cb.onStopped('queued');
    } catch (e) {
      this.cb.onError(`Auto-journey stop failed: ${e instanceof Error ? e.message : 'Unknown error'}`);
      this.cb.onStopped('error');
    } finally {
      this.setState('sniffing');
      void this.startSniffing();
    }
  }

  private scheduleForceStop(): void {
    if (this.forceStopTimer) clearTimeout(this.forceStopTimer);
    this.forceStopTimer = setTimeout(() => {
      if (this.state === 'recording') void this.triggerStop();
    }, MAX_JOURNEY_MS);
  }
}
