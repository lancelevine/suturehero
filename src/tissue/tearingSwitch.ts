/**
 * Tissue tearing switch (Lance, 2026-12-19: "for now we should disable tissue tearing"). Off by default:
 * forcing the needle keeps it on its curve instead of tearing it out, and a tight thread does not cut
 * through the skin. `?tearing=1` turns both back on.
 */
export function tearingEnabled(search: string = (globalThis as { location?: { search?: string } }).location?.search ?? ''): boolean {
  return new URLSearchParams(search).get('tearing') === '1';
}
