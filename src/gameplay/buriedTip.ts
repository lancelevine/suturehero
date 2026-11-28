/** Needle tips that don't come out (roadmap). A curved needle only travels its own arc: on a bite
 * too wide or too deep for it, the eye reaches the entry before the tip has come out of the skin,
 * and the tip stays buried. Warns when the eye is within BURIED_MARGIN radians of the entry and the
 * pass has no exit yet. */
export const BURIED_MARGIN = 0.25;
export const BURIED_WARNING = 'The tip is not coming out: this bite is too wide or deep for the needle · back out and take a smaller bite, or use a larger needle';

export function tipBuried(eyeAngle: number | null, hasExit: boolean) {
  return eyeAngle !== null && !hasExit && eyeAngle > -BURIED_MARGIN;
}
