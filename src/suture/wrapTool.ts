/**
 * Which instrument the long strand is being wrapped around during free tying (0.529).
 * Wraps may go around either the needle driver or the forceps; the other instrument
 * holds the long strand while the wrapped one takes the short tail. The forceps qualifies only when its whole prongs collide
 * with the thread (default since 0.532; not with `?knotForcepsShaft=0`), since otherwise the strand passes through it.
 * `?wrapTool=driver` restores the old driver-only rule.
 */

/** The other instrument must lead by this many turns before the wrapped tool switches (hysteresis). */
export const WRAP_TOOL_SWITCH_TURNS = 0.25;

export type WrapToolId = 'left' | 'right';

export function wrapEitherToolRequested(search = typeof location === 'undefined' ? '' : location.search) {
  return new URLSearchParams(search).get('wrapTool') !== 'driver';
}

/**
 * Choose the wrapped tool from each instrument's winding (turns, signed).
 * `right` is the needle driver, `left` the forceps.
 */
export function chooseWrapTool(previous: WrapToolId, driverTurns: number, forcepsTurns: number, forcepsEligible: boolean): WrapToolId {
  if (!forcepsEligible) return 'right';
  const driver = Math.abs(driverTurns);
  const forceps = Math.abs(forcepsTurns);
  if (previous === 'right') return forceps > driver + WRAP_TOOL_SWITCH_TURNS ? 'left' : 'right';
  return driver > forceps + WRAP_TOOL_SWITCH_TURNS ? 'right' : 'left';
}
