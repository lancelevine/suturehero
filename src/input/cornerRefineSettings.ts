/**
 * Marker corner refinement settings (build 0.535). Edge-line refinement (src/input/edgeLineCorners.ts) is the
 * default; ?cornerRefine=harris restores the older Harris refinement, which pulls corners about 2 px into the
 * black square so depth reads far.
 *
 * Edge fitting first undoes the camera's gamma encoding (?edgeGamma, default 2.2). Blur happens in linear light,
 * so in gamma-encoded grey values the strongest gradient sits inside the black square and markers read small.
 * Synthetic benchmark (scripts/benchmark-tracking.mjs, single camera): tracker-centre distance mean absolute error
 * 10.7 mm without linearization → 5.3 mm with it. Synthetic only; a real camera's gamma is assumed, not measured.
 * ?edgeGamma=1 turns the linearization off.
 */
export type CornerRefineMode = 'harris' | 'edges';

export const DEFAULT_EDGE_GAMMA = 2.2;
const MIN_EDGE_GAMMA = 1;
const MAX_EDGE_GAMMA = 3;

export function cornerRefineMode(search: string): CornerRefineMode {
  return new URLSearchParams(search).get('cornerRefine') === 'harris' ? 'harris' : 'edges';
}

export function edgeGamma(search: string): number {
  const raw = new URLSearchParams(search).get('edgeGamma');
  if (raw === null) return DEFAULT_EDGE_GAMMA;
  const value = Number(raw);
  if (!Number.isFinite(value)) return DEFAULT_EDGE_GAMMA;
  return Math.min(MAX_EDGE_GAMMA, Math.max(MIN_EDGE_GAMMA, value));
}

/** Lookup table from encoded grey (0–255) to linear-light grey on the same 0–255 scale. */
export function linearGreyTable(gamma: number): Float32Array {
  const table = new Float32Array(256);
  for (let value = 0; value < 256; value++) table[value] = 255 * Math.pow(value / 255, gamma);
  return table;
}

/** Encoded grey (0–255, may be fractional) → linear-light grey, interpolating the table. */
export function linearGreyFunction(gamma: number): (value: number) => number {
  const table = linearGreyTable(gamma);
  return (value) => {
    const clamped = Math.min(255, Math.max(0, value));
    const low = Math.floor(clamped);
    const high = Math.min(255, low + 1);
    return table[low] + (table[high] - table[low]) * (clamped - low);
  };
}
