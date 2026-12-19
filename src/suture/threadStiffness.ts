/**
 * Resting-thread stiffness (2026-12-02, Lance: resting suture looked "very coiled and fake, like little
 * circles linked together"). The strand's gentle straightening of shallow bends (ThreadStrand.projectBends)
 * pushed neighbours apart, which compressed slack thread into a tight helix. The new rule makes the needle's working thread (SutureModel.strand, not the knot strands, whose wraps need the
 * old rule) smooth shallow bends by moving the middle point toward its neighbours' midpoint, which
 * does not compress slack thread into coils. Skin only until 0.496 (it was noted to fight the tube contact in
 * microsurgery; the microsurgery tests and check-guided-thread pass with it, and without it the longer thread's
 * slack hops on the tray). 0.02 is the largest that still lets the guided thread settle (GuidedThreadSettling).
 * On by default; `?threadStiff=0` / THREAD_STIFF=0 for the old rule.
 */
/** Gentle straightening of shallow bends, per solver iteration (× suture bend factor). */
export const SOFT_BEND_STIFFNESS = 0.015;
export const STIFF_BEND_STIFFNESS = 0.02;

export function threadStiffRequested(): boolean {
  const search = typeof location === 'undefined' ? '' : location.search;
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  // On by default since 2026-12-02 (all knot tests pass); ?threadStiff=0 / THREAD_STIFF=0 restores the old rule.
  return new URLSearchParams(search).get('threadStiff') !== '0' && env?.THREAD_STIFF !== '0';
}


