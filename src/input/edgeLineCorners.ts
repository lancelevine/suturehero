/**
 * Edge-line corner refinement (2026-11-30, work order step 4, single-camera track). The Harris refinement in
 * arucoWorker.ts pulls each marker corner about 2 px into the black square, so markers read small and depth
 * reads far (benchmark: +64 mm at 500 mm). This fits a straight line to each side of the black square from the
 * image gradient and intersects neighbouring lines, which does not bias corners inward.
 * Classic worker copy: keep arucoWorker.ts in sync with this tested module.
 */
export interface Point { x: number; y: number }
/** Grey value (0–255) at whole pixel (x, y); outside the image returns NaN. */
export type GreySampler = (x: number, y: number) => number;

/** Samples per side, spread over the middle part of each edge. */
export const EDGE_SAMPLES = 12;
/** Share of each side next to a corner left out (corners blur both edges together). */
export const CORNER_MARGIN = 0.2;
/** How far across the edge to search for the strongest gradient (px). */
export const NORMAL_SEARCH_PX = 3;
/** Spacing of samples across the edge (px). */
export const NORMAL_STEP_PX = 0.25;
/** Minimum points per side for a line fit; otherwise the original corners are kept. */
export const MIN_EDGE_POINTS = 5;
/** Largest corner move accepted (px); a bigger one means the fit went wrong, so the corner is kept. */
export const MAX_CORNER_SHIFT_PX = 3;

/** Bilinear grey value at a sub-pixel position. */
export function bilinear(grey: GreySampler, x: number, y: number) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const a = grey(x0, y0), b = grey(x0 + 1, y0), c = grey(x0, y0 + 1), d = grey(x0 + 1, y0 + 1);
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
}

/** Sub-pixel offset of the strongest grey change along `normal` from `point`, or null when there is no clear edge. */
function edgeOffset(grey: GreySampler, point: Point, normal: Point, toLinear?: (value: number) => number): number | null {
  const steps: number[] = [];
  const values: number[] = [];
  for (let t = -NORMAL_SEARCH_PX - 1; t <= NORMAL_SEARCH_PX + 1; t += NORMAL_STEP_PX) {
    steps.push(t);
    values.push(bilinear(grey, point.x + normal.x * t, point.y + normal.y * t));
  }
  if (values.some((v) => !Number.isFinite(v))) return null;
  let best = -1, bestIndex = -1;
  // Central difference over ±1 sample: a smooth gradient profile whose peak is the edge.
  const gradient = values.map((_, i) => (i === 0 || i === values.length - 1 ? 0 : Math.abs(values[i + 1] - values[i - 1])));
  for (let i = 1; i < values.length - 1; i++) if (gradient[i] > best) { best = gradient[i]; bestIndex = i; }
  if (best < 20 * NORMAL_STEP_PX || bestIndex <= 1 || bestIndex >= values.length - 2) return null;
  // Edge presence is judged on the camera's grey values above; the position on linear light (cornerRefineSettings.ts),
  // so a dim edge whose linear values are tiny is still refined.
  if (toLinear) {
    const linear = values.map(toLinear);
    const linearGradient = linear.map((_, i) => (i === 0 || i === linear.length - 1 ? 0 : Math.abs(linear[i + 1] - linear[i - 1])));
    best = -1;
    for (let i = 1; i < linear.length - 1; i++) if (linearGradient[i] > best) { best = linearGradient[i]; bestIndex = i; }
    for (let i = 0; i < gradient.length; i++) gradient[i] = linearGradient[i];
    if (!(best > 0) || bestIndex <= 1 || bestIndex >= values.length - 2) return null;
  }
  // Gradient-weighted centroid around the peak (above half its height): steadier than a 3-point parabola on
  // diagonal edges, where bilinear sampling makes the gradient profile slightly lopsided.
  let weight = 0, sum = 0;
  for (let i = 1; i < values.length - 1; i++) {
    const g = gradient[i] - best / 2;
    if (g <= 0 || Math.abs(steps[i] - steps[bestIndex]) > 1.5) continue;
    weight += g;
    sum += g * steps[i];
  }
  return weight > 0 ? sum / weight : steps[bestIndex];
}

/** Total-least-squares line through points: a point on it and its unit direction. */
function fitLine(points: Point[]) {
  const cx = points.reduce((s, p) => s + p.x, 0) / points.length;
  const cy = points.reduce((s, p) => s + p.y, 0) / points.length;
  let xx = 0, xy = 0, yy = 0;
  for (const p of points) { const dx = p.x - cx, dy = p.y - cy; xx += dx * dx; xy += dx * dy; yy += dy * dy; }
  const angle = 0.5 * Math.atan2(2 * xy, xx - yy);
  return { point: { x: cx, y: cy }, direction: { x: Math.cos(angle), y: Math.sin(angle) } };
}

function intersect(a: ReturnType<typeof fitLine>, b: ReturnType<typeof fitLine>): Point | null {
  const cross = a.direction.x * b.direction.y - a.direction.y * b.direction.x;
  if (Math.abs(cross) < 1e-6) return null;
  const dx = b.point.x - a.point.x, dy = b.point.y - a.point.y;
  const t = (dx * b.direction.y - dy * b.direction.x) / cross;
  return { x: a.point.x + a.direction.x * t, y: a.point.y + a.direction.y * t };
}

/** Refines the four corners of a marker quad (in order around the square). Keeps a corner when its fit fails. */
/** `toLinear` (optional) maps camera grey to linear light before locating each edge (cornerRefineSettings.ts). */
export function refineCornersByEdges(grey: GreySampler, corners: readonly Point[], toLinear?: (value: number) => number): Point[] {
  if (corners.length !== 4) return [...corners];
  const lines = corners.map((from, side) => {
    const to = corners[(side + 1) % 4];
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    if (length < 8) return null;
    const along = { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
    const normal = { x: -along.y, y: along.x };
    const points: Point[] = [];
    for (let i = 0; i < EDGE_SAMPLES; i++) {
      const t = CORNER_MARGIN + (1 - 2 * CORNER_MARGIN) * (i + 0.5) / EDGE_SAMPLES;
      const sample = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
      const offset = edgeOffset(grey, sample, normal, toLinear);
      if (offset !== null) points.push({ x: sample.x + normal.x * offset, y: sample.y + normal.y * offset });
    }
    return points.length >= MIN_EDGE_POINTS ? fitLine(points) : null;
  });
  return corners.map((corner, i) => {
    const before = lines[(i + 3) % 4], after = lines[i];
    const refined = before && after ? intersect(before, after) : null;
    if (!refined || Math.hypot(refined.x - corner.x, refined.y - corner.y) > MAX_CORNER_SHIFT_PX) return { ...corner };
    return refined;
  });
}
