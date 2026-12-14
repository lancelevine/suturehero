/**
 * Panel message after an Invert box changes (0.480, Lance: "clicking the invert box will affect
 * multiple boxes"). Reversing one rotation alone would mirror the motion, which no real instrument
 * can do, so the calibration also flips a companion axis; say which, and why, in plain words.
 */
export const ROTATION_NAMES = ['forward/back tilt', 'shaft roll', 'left/right tilt'] as const;

export function invertMessage(rotationIndex: number, companion: number, stereoTipSaved: boolean): string {
  const parts: string[] = [];
  if (rotationIndex >= 0 && companion >= 0) {
    parts.push(`Changed the ${ROTATION_NAMES[rotationIndex]} direction; ${ROTATION_NAMES[companion]} also adjusted, because reversing one turn alone would mirror the instrument.`);
    parts.push('Reversing all three is not possible here (it would also mirror); if every turn is backwards, the tracking frame is wrong, so report it.');
  } else {
    parts.push('Direction updated · previewing live.');
  }
  if (stereoTipSaved) parts.push('With a stereo workspace set, the 3D view uses the calibrated tip and ignores these boxes.');
  parts.push('Save to keep it.');
  return parts.join(' ');
}
