import { leavesDeadSpace } from '../gameplay/deadSpace';
import { WOUND_ENDS } from './stitchOrder';

/**
 * End-stitch depth (roadmap: "Closing the wound ends", 2026-12-01): the completed pass nearest each
 * wound apex should be placed near the apex and reach the deep dermis, or the end of the wound stays
 * open underneath. Uses the dead-space rule (deadSpace.ts). Approximate, practice scene.
 */
/** A pass this close to an apex along the wound (scene units, ≈ 7 mm) counts as its end stitch. */
export const END_STITCH_REACH = 0.25;

export type EndStitch = 'full depth' | 'too shallow' | 'none yet';

export interface PassForEnds { entry: { z: number }; exit: { z: number } | null; depth: number }

export function endStitches(passes: readonly PassForEnds[], ends: { min: number; max: number } = WOUND_ENDS): { near: EndStitch; far: EndStitch } {
  const grade = (apex: number): EndStitch => {
    const candidates = passes
      .filter((p) => p.exit)
      .map((p) => ({ p, distance: Math.abs((p.entry.z + p.exit!.z) / 2 - apex) }))
      .filter((c) => c.distance <= END_STITCH_REACH)
      .sort((a, b) => a.distance - b.distance);
    if (!candidates.length) return 'none yet';
    return leavesDeadSpace(candidates[0].p.depth) ? 'too shallow' : 'full depth';
  };
  return { near: grade(ends.min), far: grade(ends.max) };
}

export function describeEndStitches(passes: readonly PassForEnds[], ends: { min: number; max: number } = WOUND_ENDS) {
  if (!passes.some((p) => p.exit)) return '';
  const { near, far } = endStitches(passes, ends);
  const word = (s: EndStitch) => (s === 'full depth' ? 'full depth ✓' : s === 'too shallow' ? 'too shallow · take it deeper' : 'no stitch at the apex yet');
  return `End stitches: near end ${word(near)}, far end ${word(far)}`;
}
