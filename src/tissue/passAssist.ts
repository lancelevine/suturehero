/**
 * Pass assist (assisted mode, gameplay/assistedMode.ts, 2026-12-24). Lance: "It's too much following
 * the curve to complete a pass". Once the tip is in, each frame's forward progress of the hand along the
 * needle's curve (from the twist or the grip, whichever says more) moves the needle ASSIST_GAIN times as
 * far, so about half the rotation completes a pass. Backing out moves 1:1. Forcing is measured against
 * where the hand itself is on the curve, so the needle running ahead is not counted as forcing.
 */
export const ASSIST_GAIN = 2;

/** New needle angle (radians) from the current needle angle and the hand's previous and current angles. */
export function assistedAngle(current: number, previousHand: number, hand: number, gain = ASSIST_GAIN): number {
  const step = hand - previousHand;
  return current + (step > 0 ? step * gain : step);
}
