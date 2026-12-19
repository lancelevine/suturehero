/** Needles that skid off the skin (roadmap). A tip meeting the skin at a shallow angle slides
 * across the surface instead of biting. Practice model: the angle limit is illustrative. */

/** Entry angles flatter than this (degrees between the needle path and the skin surface) skid. */
export const SKID_ANGLE_DEG = 20;
export const SKID_MESSAGE = 'Needle skidded · the tip met the skin too flat · lift the hand so the tip enters closer to 90°';

/**
 * Skidding is off by default since 0.498 (Lance, 2026-12-19: "a bit too much … times I enter the skin it should count
 * but it says angle is too flat"): the entry angle comes from the tracked needle orientation, whose error is larger
 * than the margin. `?needleSkid=1` turns it back on.
 */
export function needleSkidRequested(search: string = (globalThis as { location?: { search?: string } }).location?.search ?? ''): boolean {
  return new URLSearchParams(search).get('needleSkid') === '1';
}

export function skids(entryAngleDeg: number, enabled = needleSkidRequested()) {
  return enabled && entryAngleDeg < SKID_ANGLE_DEG;
}
