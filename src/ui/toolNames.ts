/**
 * Name of the right-hand tool shown in the scene legend (moved out of main.ts's animation loop unchanged,
 * 2026-12-07): scissors or needle driver, microsurgical in the microsurgery scene, and the hand it is in.
 */
export function rightToolName(scissors: boolean, microsurgery: boolean, leftHanded: boolean) {
  if (scissors) return microsurgery ? 'Westcott scissors' : 'Mayo scissors';
  if (microsurgery) return 'Castroviejo driver';
  return leftHanded ? 'Left needle driver' : 'Right needle driver';
}
