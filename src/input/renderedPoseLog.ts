/**
 * The pose each instrument was last drawn at, with its stereo source, for tracking recordings
 * (build 0.463). Recordings otherwise store only the single-camera targets, so stereo fallback
 * lag (Lance, 2026-12-13) could not be measured from them.
 */
export type RenderedPoseEntry = {
  instrument: string;
  position: number[];
  quaternion: number[];
  /** 'stereo', 'camera1', 'camera2', 'lost' in stereo mode; 'mono' with one camera. */
  source: string;
  at: number;
};

import { logTrackingEvent, trackingEventCaptureActive } from './trackingEventLog';

const latest = new Map<string, RenderedPoseEntry>();

export function recordRenderedPose(entry: RenderedPoseEntry): void {
  latest.set(entry.instrument, entry);
  if (trackingEventCaptureActive()) logTrackingEvent({ t: entry.at, kind: 'pose', instrument: entry.instrument, source: entry.source, position: entry.position.map((n) => Math.round(n * 1e4) / 1e4) });
}

/** Entries no older than `maxAgeMs` at `now`, copied so callers cannot change the log. */
export function renderedPoseSnapshot(now: number, maxAgeMs: number): RenderedPoseEntry[] {
  return [...latest.values()]
    .filter((entry) => now - entry.at <= maxAgeMs)
    .map((entry) => ({ ...entry, position: [...entry.position], quaternion: [...entry.quaternion] }));
}

export function clearRenderedPoseLog(): void {
  latest.clear();
}
