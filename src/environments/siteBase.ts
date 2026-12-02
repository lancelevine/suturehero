/**
 * What lies under the skin at each body site (case builder, Lance 2026-12-02). With `?caseBuilder=1`
 * the fat layer ends higher and a base layer is drawn beneath it (muscle, tendon or bone); a bite that
 * reaches it is flagged. PLACEHOLDER anatomy chosen by Claude, to be corrected by Lance (Questions list).
 * Not scored.
 */
export type SiteBase = 'muscle' | 'tendon' | 'bone';

export const SITE_BASE: Readonly<Record<string, SiteBase>> = {
  forearm: 'muscle',
  face: 'muscle',
  scalp: 'bone',
  hand: 'tendon',
  fragile: 'muscle',
  back: 'muscle',
};

/** Base layer look (colour, roughness). */
export const BASE_LOOK: Readonly<Record<SiteBase, { color: number; roughness: number }>> = {
  muscle: { color: 0x9e3b3b, roughness: 0.6 },
  tendon: { color: 0xece4d6, roughness: 0.3 },
  bone: { color: 0xe8dcc0, roughness: 0.75 },
};

/** Base layer bounds (scene units): from the pad bottom to where the fat now ends. */
export const BASE_BOTTOM = 0.04;
export const BASE_TOP = 0.18;

export function caseBuilderRequested(search: string = (globalThis as { location?: { search?: string } }).location?.search ?? '') {
  return new URLSearchParams(search).get('caseBuilder') === '1';
}

export function siteBase(siteId: string | undefined): SiteBase {
  return (siteId && SITE_BASE[siteId]) || 'muscle';
}

/** Warning when a bite reaches the base layer. */
export function describeBaseHit(base: SiteBase) {
  if (base === 'bone') return 'Needle on bone · back out and take a shallower bite';
  if (base === 'tendon') return 'Needle in tendon · too deep; tendons glide under the skin and must not be caught';
  return 'Needle into muscle · too deep for a skin stitch';
}
