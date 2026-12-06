/**
 * Incision length in the case builder (Lance, 2026-12-05; `?caseBuilder=1&woundLength=short|long`).
 * Sets the wound's half-length along z (scene units, 27 mm per unit): short ≈ 30 mm, standard ≈ 59 mm
 * (the old fixed wound), long ≈ 81 mm. The stitch course, stitch-order, density and end checks follow
 * it. Without the case builder the wound stays standard. Illustrative lengths, not a clinical rule.
 */
export const WOUND_HALF_LENGTHS = { short: 0.55, standard: 1.1, long: 1.5 } as const;
export type WoundLength = keyof typeof WOUND_HALF_LENGTHS;

export function woundLengthRequested(search: string = (globalThis as { location?: { search?: string } }).location?.search ?? ''): WoundLength {
  const params = new URLSearchParams(search);
  if (params.get('caseBuilder') !== '1') return 'standard';
  const value = params.get('woundLength');
  return value === 'short' || value === 'long' ? value : 'standard';
}

export function woundHalfLength(search?: string) {
  return woundSpec(search).halfLength;
}

/** Any incision length in mm (`?caseBuilder=1&woundLengthMm=…`, 2026-12-06), clamped to this range. */
export const WOUND_LENGTH_MM_RANGE = { min: 10, max: 200 } as const;
/** Half-width of the visible pad strip on a body mesh (`stripMm`, mm either side of the wound). Above ~25 mm the strip no longer fits on top of a forearm (2026-12-06 screenshot). */
export const STRIP_MM_RANGE = { min: 10, max: 25, standard: 20 } as const;
const MM_PER_UNIT = 27;

const clamp = (value: number, range: { min: number; max: number }) => Math.min(range.max, Math.max(range.min, value));

/**
 * The case's wound in one place: incision length (mm and scene half-length) and the visible strip's
 * half-width on a body mesh. `woundLengthMm` wins over the `woundLength` preset. Read once at page
 * load; the case builder reloads the page to change it.
 */
export function woundSpec(search: string = (globalThis as { location?: { search?: string } }).location?.search ?? '') {
  const params = new URLSearchParams(search);
  const caseBuilder = params.get('caseBuilder') === '1';
  const lengthParam = Number(params.get('woundLengthMm'));
  const customLength = caseBuilder && params.has('woundLengthMm') && Number.isFinite(lengthParam) && lengthParam > 0;
  const halfLength = customLength ? clamp(lengthParam, WOUND_LENGTH_MM_RANGE) / 2 / MM_PER_UNIT : WOUND_HALF_LENGTHS[woundLengthRequested(search)];
  const stripParam = Number(params.get('stripMm'));
  const stripHalfWidthMm = caseBuilder && params.has('stripMm') && Number.isFinite(stripParam) && stripParam > 0 ? clamp(stripParam, STRIP_MM_RANGE) : STRIP_MM_RANGE.standard;
  return { halfLength, lengthMm: Math.round(2 * halfLength * MM_PER_UNIT), stripHalfWidthMm };
}
