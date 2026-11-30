import type { MarkerObservation } from './arucoTracking';
import { CameraDelayEstimator, type DelayEstimate } from './cameraDelayEstimator';
import { StereoFrames } from './StereoFrames';

/**
 * Stereo frames with camera 2's timestamps corrected for its estimated extra delay (2026-11-30, work order step 4).
 * Every pushed frame feeds a CameraDelayEstimator; with correction on (`?stereoDelay=auto`), camera 2's frames are
 * stored at `at − delay` so pairing combines views of the same moment. Off, it behaves exactly like StereoFrames
 * (the estimate is still kept for diagnostics).
 */
/** How often the delay is re-estimated (ms). */
export const ESTIMATE_INTERVAL_MS = 500;
/** Weight of a new estimate in the running delay (the rest keeps the previous value). */
export const DELAY_SMOOTHING = 0.3;
/** Smallest step between camera 2's corrected timestamps (ms). */
export const MIN_FRAME_STEP_MS = 0.1;

export class DelayCorrectedStereoFrames extends StereoFrames {
  readonly estimator = new CameraDelayEstimator();
  /** Current smoothed delay of camera 2 (ms), or null before a trusted estimate. */
  delayMs: number | null = null;
  lastEstimate: DelayEstimate | null = null;
  private lastEstimateAt = -Infinity;
  private lastSecondAt = -Infinity;

  constructor(readonly correct: boolean) {
    super();
  }

  override push(camera: 0 | 1, at: number, markers: MarkerObservation[]) {
    const centres = new Map(markers.filter((m) => m.corners.length === 4).map((m) => [m.id, {
      x: m.corners.reduce((s, p) => s + p.x, 0) / 4,
      y: m.corners.reduce((s, p) => s + p.y, 0) / 4,
    }]));
    this.estimator.push(camera, at, centres);
    if (at - this.lastEstimateAt >= ESTIMATE_INTERVAL_MS) {
      this.lastEstimateAt = at;
      this.lastEstimate = this.estimator.estimate();
      if (this.lastEstimate) this.delayMs = this.delayMs === null ? this.lastEstimate.delayMs : this.delayMs + (this.lastEstimate.delayMs - this.delayMs) * DELAY_SMOOTHING;
    }
    const shift = camera === 1 && this.correct && this.delayMs !== null ? this.delayMs : 0;
    let stored = at - shift;
    // A growing delay estimate must not move camera 2's time backwards: StereoFrames drops non-increasing frames.
    if (camera === 1) {
      stored = Math.max(stored, this.lastSecondAt + MIN_FRAME_STEP_MS);
      this.lastSecondAt = stored;
    }
    super.push(camera, stored, markers);
  }

  override clear() {
    super.clear();
    this.estimator.clear();
    this.delayMs = null;
    this.lastEstimate = null;
    this.lastEstimateAt = -Infinity;
    this.lastSecondAt = -Infinity;
  }
}

/** Status text for the Tracking Lab: the estimated delay of camera 2 and whether it is being applied. */
export function describeStereoDelay(frames: Pick<DelayCorrectedStereoFrames, 'delayMs' | 'lastEstimate' | 'correct'>): string {
  if (frames.delayMs === null) return 'Camera 2 delay: not estimated yet (move an instrument)';
  const confidence = frames.lastEstimate ? ` · match ${frames.lastEstimate.correlation.toFixed(2)}` : ' · last estimate not trusted';
  const applied = frames.correct ? 'corrected' : 'not corrected (add ?stereoDelay=auto)';
  return `Camera 2 delay ≈ ${Math.round(frames.delayMs)} ms${confidence} · ${applied}`;
}

/** `?stereoDelay=auto` turns the correction on (default off until checked on the real cameras). */
export function createStereoFrames(search = typeof location === 'undefined' ? '' : location.search) {
  return new DelayCorrectedStereoFrames(new URLSearchParams(search).get('stereoDelay') === 'auto');
}
