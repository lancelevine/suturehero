/**
 * Assisted mode (Lance, 2026-12-24, after "It is literally impossible"): exact physics driven by noisy
 * camera tracking made picking up the needle, completing a pass and tying feel impossible. Assisted
 * mode keeps the trainee in charge of what teaches suturing (where the bite goes, its angle and depth,
 * knot type) and lets the simulator carry what tracking noise makes unfair:
 *
 * - the instruments leave the loose thread alone until it runs through the tissue (suture/threadContactGate.ts);
 * - once the tip is in, forward hand movement carries the needle along its curve with extra gain
 *   (tissue/FreeNeedlePass.ts `assist`), so the arc need not be traced exactly.
 *
 * On by default in the browser; `?assist=0` is the realistic mode (full physics, the old behaviour).
 * Unit tests run without a page location, so they keep the realistic behaviour unless they opt in.
 */
export function assistedModeEnabled(search?: string): boolean {
  const location = (globalThis as { location?: { search?: string } }).location;
  const query = search ?? location?.search;
  if (query === undefined) return false;
  return new URLSearchParams(query).get('assist') !== '0';
}
