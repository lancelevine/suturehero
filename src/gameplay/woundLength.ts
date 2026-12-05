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
  return WOUND_HALF_LENGTHS[woundLengthRequested(search)];
}
