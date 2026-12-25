/**
 * Getting a needle back out of the tissue (Lance, 2026-12-24: "The needle stays in the tissue and won't
 * pull out"). In his 8:44 PM recording the bite was too deep for the tip to come out, the needle stayed
 * at one spot for 10 s while the held driver moved up to about 13 mm, and tissue tearing (off by default
 * since 0.484) gave no way out. Two causes:
 *
 * 1. Advance read the needle angle as the larger of the twist and the hand's grip position along the
 *    curve (0.487), so backing out needed both readings to come back. With noisy rotation tracking they
 *    rarely agreed. Now the reading that moved farther from the current angle wins, in either direction.
 * 2. With tearing off, a hard pull away from the curve did nothing. Now holding the needle more than
 *    PULL_OUT_UNITS off its curve for PULL_OUT_SECONDS backs it out cleanly (an abandoned pass, no tear).
 *
 * `?needleEscape=0` restores the old behaviour.
 */

/** How far (scene units, about 11 mm) and how long (s) the hand must pull the needle off its curve to remove it when tearing is off. */
export const PULL_OUT_UNITS = 0.4;
export const PULL_OUT_SECONDS = 0.5;

export function needleEscapeEnabled(search: string = (globalThis as { location?: { search?: string } }).location?.search ?? ''): boolean {
  return new URLSearchParams(search).get('needleEscape') !== '0';
}

/**
 * The needle's new angle along its curve from the two readings (radians). `escape` off: the larger one
 * (old behaviour, so backing out needed both). On: whichever moved farther from the current angle.
 */
export function advanceAngle(current: number, twist: number, grip: number, escape: boolean): number {
  if (!escape) return Math.max(twist, grip);
  return Math.abs(grip - current) > Math.abs(twist - current) ? grip : twist;
}
