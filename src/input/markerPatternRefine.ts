/**
 * Aligns a flow-tracked marker quad to the marker's known printed pattern in the current image (0.525).
 *
 * The optical-flow tracker (markerFlow.ts) moves each quad from the previous frame with a shared shift, turn
 * and scale. Its error therefore builds up from frame to frame, and it cannot follow the perspective change
 * when a face turns. Offline on Lance's 1:13 PM recording (19 December, camera 1, 300 frames), flow quads
 * started from a decode drifted from later decodes by a median 0.9 px after one frame and 2.8 px after eight
 * (p90 6.0 px, 21% over 5 px). Those drifted, shrunken quads were what spoiled the stereo rig fits.
 *
 * This fit warps the ideal marker (black border, 4×4 code cells, white label margin) through a homography
 * (8 degrees of freedom) and adjusts it, with a free brightness gain and offset, until it best matches the
 * image. Nothing builds up between frames. Same recording: after eight frames the median error was 1.1 px and
 * p90 1.4 px (none over 5 px). Fits on paired decodes from both cameras were also more consistent (stereo fit
 * error median 1.44 → 1.21 px). A fit whose pattern match (correlation) is below MIN_PATTERN_CORRELATION, or that
 * moves a corner more than MAX_CORNER_MOVE_PX, is not used.
 * Approximate: checked offline on one recording.
 *
 * Works on pyramid level 0 (half the flow resolution); corners are in flow pixels.
 */
import type { MarkerObservation } from './arucoTracking';
import { MARKER_CODES } from './arucoDictionary';
import type { GrayFrame } from './markerFlow';

/** A fit that matches the printed pattern worse than this (correlation, 0–1) is not used. */
export const MIN_PATTERN_CORRELATION = 0.6;
/** A fit that moves any corner further than this from the flow estimate (flow px) is not used. */
export const MAX_CORNER_MOVE_PX = 4;
/** Gauss–Newton steps per marker. */
export const PATTERN_ITERATIONS = 6;
/** Samples per side of the template grid, which covers the black square plus one cell of white margin. */
const GRID = 24;
/** The grid spans marker coordinates −1/6 … 7/6 (the square is 0 … 1, six cells across). */
const GRID_START = -1 / 6;
const GRID_STEP = (8 / 6) / GRID;
/** Largest change per step to any homography-mapped corner (level-0 px). */
const MAX_STEP_PX = 1;

type Point = { x: number; y: number };
type Homography = number[];

/** Whether a 6×6 marker cell is white: border cells black, the margin white, code cells from MARKER_CODES (MSB first, row-major). */
export function patternCellWhite(id: number, cellX: number, cellY: number): boolean {
  if (cellX < 0 || cellY < 0 || cellX > 5 || cellY > 5) return true;
  if (cellX === 0 || cellY === 0 || cellX === 5 || cellY === 5) return false;
  const bit = (cellY - 1) * 4 + (cellX - 1);
  return ((MARKER_CODES[id] >> (15 - bit)) & 1) === 1;
}

const templates = new Map<number, { u: Float64Array; v: Float64Array; value: Float64Array }>();
/** Template samples, each averaged over its footprint (3×3 sub-samples) so cell edges are soft as in a camera image. */
function templateFor(id: number) {
  const cached = templates.get(id);
  if (cached) return cached;
  const count = GRID * GRID;
  const u = new Float64Array(count), v = new Float64Array(count), value = new Float64Array(count);
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) {
      const k = j * GRID + i;
      u[k] = GRID_START + (i + 0.5) * GRID_STEP;
      v[k] = GRID_START + (j + 0.5) * GRID_STEP;
      let white = 0;
      for (let b = 0; b < 3; b++) {
        for (let a = 0; a < 3; a++) {
          const su = GRID_START + (i + (a + 0.5) / 3) * GRID_STEP;
          const sv = GRID_START + (j + (b + 0.5) / 3) * GRID_STEP;
          if (patternCellWhite(id, Math.floor(su * 6), Math.floor(sv * 6))) white++;
        }
      }
      value[k] = white / 9;
    }
  }
  const template = { u, v, value };
  templates.set(id, template);
  return template;
}

/** Homography taking the unit square (0,0),(1,0),(1,1),(0,1) to the four corners, as [h0…h7] with h8 = 1. */
export function squareToQuad(corners: Point[]): Homography | null {
  const [p0, p1, p2, p3] = corners;
  const dx1 = p1.x - p2.x, dx2 = p3.x - p2.x, dy1 = p1.y - p2.y, dy2 = p3.y - p2.y;
  const sx = p0.x - p1.x + p2.x - p3.x, sy = p0.y - p1.y + p2.y - p3.y;
  const determinant = dx1 * dy2 - dx2 * dy1;
  if (Math.abs(determinant) < 1e-9) return null;
  const g = (sx * dy2 - dx2 * sy) / determinant, h = (dx1 * sy - sx * dy1) / determinant;
  return [p1.x - p0.x + g * p1.x, p3.x - p0.x + h * p3.x, p0.x, p1.y - p0.y + g * p1.y, p3.y - p0.y + h * p3.y, p0.y, g, h];
}

function mapPoint(H: Homography, u: number, v: number): Point {
  const w = H[6] * u + H[7] * v + 1;
  return { x: (H[0] * u + H[1] * v + H[2]) / w, y: (H[3] * u + H[4] * v + H[5]) / w };
}

function quadOf(H: Homography): Point[] {
  return [mapPoint(H, 0, 0), mapPoint(H, 1, 0), mapPoint(H, 1, 1), mapPoint(H, 0, 1)];
}

function inside(frame: GrayFrame, x: number, y: number) {
  return x >= 1 && y >= 1 && x < frame.width - 2 && y < frame.height - 2;
}

function sampleAt(frame: GrayFrame, x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y), dx = x - ix, dy = y - iy, i = iy * frame.width + ix, p = frame.pixels;
  return p[i] * (1 - dx) * (1 - dy) + p[i + 1] * dx * (1 - dy) + p[i + frame.width] * (1 - dx) * dy + p[i + frame.width + 1] * dx * dy;
}

type Match = { cost: number; gain: number; bias: number; correlation: number; image: Float64Array; x: Float64Array; y: Float64Array; w: Float64Array };

/** Image samples under the warped template, with the least-squares brightness gain/offset and the leftover cost. */
function match(frame: GrayFrame, template: ReturnType<typeof templateFor>, H: Homography): Match | null {
  const count = template.value.length;
  const image = new Float64Array(count), x = new Float64Array(count), y = new Float64Array(count), w = new Float64Array(count);
  let sumT = 0, sumI = 0, sumTT = 0, sumTI = 0, sumII = 0;
  for (let k = 0; k < count; k++) {
    const u = template.u[k], v = template.v[k];
    const weight = H[6] * u + H[7] * v + 1;
    const px = (H[0] * u + H[1] * v + H[2]) / weight, py = (H[3] * u + H[4] * v + H[5]) / weight;
    if (!inside(frame, px, py)) return null;
    const value = sampleAt(frame, px, py), t = template.value[k];
    image[k] = value; x[k] = px; y[k] = py; w[k] = weight;
    sumT += t; sumI += value; sumTT += t * t; sumTI += t * value; sumII += value * value;
  }
  const varianceT = sumTT / count - (sumT / count) ** 2;
  const varianceI = sumII / count - (sumI / count) ** 2;
  const covariance = sumTI / count - (sumT / count) * (sumI / count);
  if (varianceT <= 0 || varianceI <= 0) return null;
  const gain = covariance / varianceT, bias = sumI / count - gain * sumT / count;
  let cost = 0;
  for (let k = 0; k < count; k++) cost += (image[k] - gain * template.value[k] - bias) ** 2;
  return { cost, gain, bias, correlation: covariance / Math.sqrt(varianceT * varianceI), image, x, y, w };
}

/** Solve the 8×8 system A·x = b by Gaussian elimination with partial pivoting. */
function solve8(A: Float64Array, b: Float64Array): Float64Array | null {
  const n = 8, M = new Float64Array(n * (n + 1));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) M[i * (n + 1) + j] = A[i * n + j];
    M[i * (n + 1) + n] = b[i];
  }
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let row = col + 1; row < n; row++) if (Math.abs(M[row * (n + 1) + col]) > Math.abs(M[pivot * (n + 1) + col])) pivot = row;
    if (Math.abs(M[pivot * (n + 1) + col]) < 1e-12) return null;
    if (pivot !== col) for (let j = 0; j <= n; j++) { const t = M[col * (n + 1) + j]; M[col * (n + 1) + j] = M[pivot * (n + 1) + j]; M[pivot * (n + 1) + j] = t; }
    for (let row = col + 1; row < n; row++) {
      const factor = M[row * (n + 1) + col] / M[col * (n + 1) + col];
      for (let j = col; j <= n; j++) M[row * (n + 1) + j] -= factor * M[col * (n + 1) + j];
    }
  }
  const x = new Float64Array(n);
  for (let i = n - 1; i >= 0; i--) {
    let s = M[i * (n + 1) + n];
    for (let j = i + 1; j < n; j++) s -= M[i * (n + 1) + j] * x[j];
    x[i] = s / M[i * (n + 1) + i];
  }
  return x;
}

/**
 * The marker's corners aligned to its printed pattern in `level0` (pyramid level 0, half flow resolution), or null
 * when the fit fails, matches the pattern poorly, or moves a corner too far. Corners in and out are flow pixels.
 */
export type PatternFit = { marker: MarkerObservation; correlation: number; homography: Homography };

export function refineToPattern(level0: GrayFrame, marker: MarkerObservation): PatternFit | null {
  if (marker.corners.length !== 4 || !Number.isInteger(marker.id) || marker.id < 0 || marker.id >= MARKER_CODES.length) return null;
  const template = templateFor(marker.id);
  const start = squareToQuad(marker.corners.map((p) => ({ x: p.x / 2, y: p.y / 2 })));
  if (!start) return null;
  let H: Homography = start;
  let current = match(level0, template, H);
  if (!current || current.gain <= 0) return null;
  let damping = 1e-3;
  const count = template.value.length;
  for (let iteration = 0; iteration < PATTERN_ITERATIONS; iteration++) {
    // Gauss–Newton on the eight homography entries: residual = image − (gain·template + bias).
    const A = new Float64Array(64), b = new Float64Array(8), J = new Float64Array(8);
    for (let k = 0; k < count; k++) {
      const px = current.x[k], py = current.y[k], w = current.w[k], u = template.u[k], v = template.v[k];
      const gx = (sampleAt(level0, px + 0.5, py) - sampleAt(level0, px - 0.5, py));
      const gy = (sampleAt(level0, px, py + 0.5) - sampleAt(level0, px, py - 0.5));
      J[0] = gx * u / w; J[1] = gx * v / w; J[2] = gx / w;
      J[3] = gy * u / w; J[4] = gy * v / w; J[5] = gy / w;
      J[6] = -(gx * px + gy * py) * u / w; J[7] = -(gx * px + gy * py) * v / w;
      const residual = current.image[k] - current.gain * template.value[k] - current.bias;
      for (let p = 0; p < 8; p++) {
        b[p] -= J[p] * residual;
        for (let q = p; q < 8; q++) A[p * 8 + q] += J[p] * J[q];
      }
    }
    for (let p = 0; p < 8; p++) for (let q = 0; q < p; q++) A[p * 8 + q] = A[q * 8 + p];
    let improved = false;
    for (let attempt = 0; attempt < 4 && !improved; attempt++) {
      const damped = A.slice();
      for (let p = 0; p < 8; p++) damped[p * 9] += damping * (A[p * 9] + 1e-9);
      const step = solve8(damped, b);
      if (!step) return null;
      let candidate = H.map((value, i) => value + step[i]);
      // Limit how far one step can move a corner, so a poor linearisation cannot throw the quad away.
      const before = quadOf(H), after = quadOf(candidate);
      const largest = Math.max(...after.map((p, i) => Math.hypot(p.x - before[i].x, p.y - before[i].y)));
      if (!Number.isFinite(largest)) return null;
      if (largest > MAX_STEP_PX) {
        const shrink = MAX_STEP_PX / largest;
        candidate = H.map((value, i) => value + step[i] * shrink);
      }
      const next = match(level0, template, candidate);
      if (next && next.gain > 0 && next.cost < current.cost) {
        H = candidate;
        current = next;
        damping = Math.max(1e-7, damping / 3);
        improved = true;
      } else {
        damping *= 10;
      }
    }
    if (!improved) break;
  }
  if (current.correlation < MIN_PATTERN_CORRELATION) return null;
  const corners = quadOf(H).map((p) => ({ x: p.x * 2, y: p.y * 2 }));
  if (corners.some((p, i) => Math.hypot(p.x - marker.corners[i].x, p.y - marker.corners[i].y) > MAX_CORNER_MOVE_PX)) return null;
  return { marker: { id: marker.id, corners }, correlation: current.correlation, homography: H };
}

/**
 * Where the decoder put the corners, in the fitted pattern's own coordinates (0.526).
 *
 * The decoder and the pattern fit place corners up to about 1 px apart (the decoder's corners come from a
 * thresholded outline). Replacing decoded corners with fitted ones every frame made a marker that alternated
 * between decoded and flow-tracked frames jump by that much, which moved a resting instrument
 * (check-marker-rest failed on 0.525). The track stores the decoded corners in pattern coordinates once, at its
 * decode, and maps them through each later fit (anchoredCorners): the corners keep the decoder's placement and
 * still do not drift.
 */
export function patternAnchor(fit: PatternFit, decodedCorners: Point[]): Point[] | null {
  const inverse = invertHomography(fit.homography);
  if (!inverse || decodedCorners.length !== 4) return null;
  return decodedCorners.map((p) => mapPoint(inverse, p.x / 2, p.y / 2));
}

/** The anchored corners (pattern coordinates from patternAnchor) placed through a later fit, in flow pixels. */
export function anchoredCorners(fit: PatternFit, anchor: Point[]): Point[] {
  return anchor.map((p) => {
    const q = mapPoint(fit.homography, p.x, p.y);
    return { x: q.x * 2, y: q.y * 2 };
  });
}

function invertHomography(H: Homography): Homography | null {
  const [a, b, c, d, e, f, g, h] = H;
  const A = e - f * h, B = f * g - d, C = d * h - e * g;
  const determinant = a * A + b * B + c * C;
  if (Math.abs(determinant) < 1e-12) return null;
  const m = [A, c * h - b, b * f - c * e, B, a - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map((v) => v / determinant);
  return [m[0] / m[8], m[1] / m[8], m[2] / m[8], m[3] / m[8], m[4] / m[8], m[5] / m[8], m[6] / m[8], m[7] / m[8]];
}

/**
 * A track that matched its pattern and then has not matched for this long (ms) is dropped as a ghost: flow has
 * most likely slid it onto the background. Tracks that never matched (markers too small or blurred for the fit)
 * are left alone. Offline, 1:13 PM recording, 30 frames after a decode: camera 1 quads more than 5 px off
 * 6% → 1% (p90 2.5 → 1.4 px), for 8% fewer good tracks; camera 2 had no such quads and kept 98% of its tracks.
 * About 8 frames at the recording's 26 frames per second.
 */
export const PATTERN_LOST_MS = 300;

/** Whether a track whose last pattern match was at `lastMatchAt` (undefined: never since its decode) should be dropped. */
export function patternLockLost(lastMatchAt: number | undefined, now: number): boolean {
  return lastMatchAt !== undefined && now - lastMatchAt > PATTERN_LOST_MS;
}

/** On unless the page has `?flowPattern=off` (read on the page and sent to the flow worker). */
export function flowPatternRefineRequested(search = typeof location === 'undefined' ? '' : location.search) {
  return new URLSearchParams(search).get('flowPattern') !== 'off';
}
