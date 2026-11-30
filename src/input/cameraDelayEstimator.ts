/**
 * Per-camera delay estimate for stereo (2026-11-30, work order step 4). Browsers stamp video frames on arrival,
 * not capture, so two unsynchronised USB cameras can each run a different delay; stereo pairing then combines
 * views of different moments (synthetic probe: 40 ms → p90 error 19–32 mm on a moving ring).
 * This estimates camera 2's extra delay relative to camera 1 from motion: marker speed rises and falls at the
 * same moments in both views (pixel scales differ, so speeds are normalised), and the lag that best lines the
 * two speed curves up is the delay. Correct camera 2's timestamps by subtracting it.
 */
export interface Point { x: number; y: number }
export interface DelayEstimate { delayMs: number; correlation: number; samples: number }

/** Lags searched (ms). */
export const MAX_DELAY_MS = 120;
export const LAG_STEP_MS = 2;
/** Speed curves are resampled on this grid (ms). */
export const GRID_MS = 4;
/** Seconds of history used. */
export const WINDOW_MS = 4000;
/** Below this correlation the estimate is not trusted (e.g. no movement). */
export const MIN_CORRELATION = 0.6;
/** Below this mean speed (px/s) there is not enough motion to estimate from. */
export const MIN_MEAN_SPEED_PX_S = 20;

interface Sample { at: number; x: number; y: number }

export class CameraDelayEstimator {
  private readonly tracks: [Map<number, Sample[]>, Map<number, Sample[]>] = [new Map(), new Map()];

  /** Add one frame's marker centres (id → centre in pixels) from a camera at its timestamp (ms). */
  push(camera: 0 | 1, at: number, centres: ReadonlyMap<number, Point>) {
    for (const [id, centre] of centres) {
      let track = this.tracks[camera].get(id);
      if (!track) { track = []; this.tracks[camera].set(id, track); }
      if (track.length && at <= track[track.length - 1].at) continue;
      track.push({ at, x: centre.x, y: centre.y });
      while (track.length && at - track[0].at > WINDOW_MS) track.shift();
    }
  }

  clear() { this.tracks[0].clear(); this.tracks[1].clear(); }

  /** Camera 2's delay relative to camera 1 (ms; positive = camera 2 later), or null when it cannot be trusted. */
  estimate(): DelayEstimate | null {
    let best: DelayEstimate | null = null;
    for (const [id, first] of this.tracks[0]) {
      const second = this.tracks[1].get(id);
      if (!second || first.length < 10 || second.length < 10) continue;
      const estimate = estimateFromTracks(first, second);
      if (estimate && (!best || estimate.correlation > best.correlation)) best = estimate;
    }
    return best && best.correlation >= MIN_CORRELATION ? best : null;
  }
}

/** Speed (px/s) on a regular grid between `from` and `to`, from a track by linear interpolation. */
function speedCurve(track: Sample[], from: number, to: number): number[] {
  const out: number[] = [];
  let j = 1;
  const positionAt = (t: number) => {
    while (j < track.length - 1 && track[j].at < t) j++;
    const a = track[j - 1], b = track[j];
    const f = b.at === a.at ? 0 : Math.max(0, Math.min(1, (t - a.at) / (b.at - a.at)));
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
  };
  let previous = positionAt(from);
  for (let t = from + GRID_MS; t <= to; t += GRID_MS) {
    const p = positionAt(t);
    out.push((Math.hypot(p.x - previous.x, p.y - previous.y) * 1000) / GRID_MS);
    previous = p;
  }
  return out;
}

/** Pearson correlation of two equal-length series (1 = identical shape, whatever the scale). */
export function pearson(a: number[], b: number[]) {
  const n = a.length;
  const meanA = a.reduce((s, v) => s + v, 0) / n, meanB = b.reduce((s, v) => s + v, 0) / n;
  let ab = 0, aa = 0, bb = 0;
  for (let i = 0; i < n; i++) { const da = a[i] - meanA, db = b[i] - meanB; ab += da * db; aa += da * da; bb += db * db; }
  return aa > 0 && bb > 0 ? ab / Math.sqrt(aa * bb) : 0;
}

export function estimateFromTracks(first: Sample[], second: Sample[]): DelayEstimate | null {
  // Camera 2 delayed by d shows at time t what camera 1 showed at t − d, so speed2(t) ≈ speed1(t − d).
  const from = Math.max(first[0].at, second[0].at) + MAX_DELAY_MS;
  const to = Math.min(first[first.length - 1].at, second[second.length - 1].at) - MAX_DELAY_MS;
  if (to - from < 500) return null;
  const a = speedCurve(first, from - MAX_DELAY_MS, to + MAX_DELAY_MS);
  const b = speedCurve(second, from, to);
  const mean = (values: number[]) => values.reduce((s, v) => s + v, 0) / values.length;
  if (mean(a) < MIN_MEAN_SPEED_PX_S || mean(b) < MIN_MEAN_SPEED_PX_S) return null;
  const offsetSteps = MAX_DELAY_MS / GRID_MS;
  let best = { delayMs: 0, correlation: -Infinity, samples: b.length };
  for (let lag = -MAX_DELAY_MS; lag <= MAX_DELAY_MS; lag += LAG_STEP_MS) {
    const shift = Math.round(lag / GRID_MS);
    // Correlate camera 2 with the matching slice of camera 1, each slice centred on its own mean.
    const slice = a.slice(offsetSteps - shift, offsetSteps - shift + b.length);
    const correlation = pearson(b, slice);
    if (correlation > best.correlation) best = { delayMs: shift * GRID_MS, correlation, samples: b.length };
  }
  return best;
}
