/**
 * The exercise title's pass-support state (moved out of main.ts's animation loop unchanged, 2026-12-07), read by
 * its styling: 'idle' between passes, 'entry' while passing through the first edge, 'opposite' when the opposite
 * edge must be held next, and 'aligned' once it is held level for the exit.
 */
export function passSupportState(passing: boolean, oppositeEdgeRequired: boolean, oppositeEdgeReady: boolean) {
  if (!passing) return 'idle';
  if (!oppositeEdgeRequired) return 'entry';
  return oppositeEdgeReady ? 'aligned' : 'opposite';
}
