/**
 * Instruction-line notes for the microsurgery scene (moved out of main.ts, 2026-12-07): vessel type (vein, diseased
 * artery), end dilation, twist or fascicle alignment, and the back-wall catch warning during a vessel bite.
 * Each returns '' outside microsurgery; non-empty notes end with ' · ' as the instruction line expects.
 */
import { microProfile, resolveMicroTarget } from '../environments/MicroTargets';
import { describeNerveAlignment, describeVesselTwist } from '../gameplay/nerveAlignment';
import { vesselBiteNote } from '../gameplay/vesselLayers';
import { stayShape } from '../tissue/stayTension';
import { endToSideRequested } from '../tissue/endToSide';

export const END_TO_SIDE_NOTE = 'End-to-side: tack the heel and toe of the opening first, then fill each side between them · ';
import { describeLumenMatch, endProfile, endScale, vesselMismatchRequested } from '../gameplay/vesselMismatch';

export interface MicrosurgeryNoteSources {
  microsurgery(): boolean;
  /** Value of the anastomosis select (artery, vein, nerve, …). */
  target(): string;
  /** The forceps hold the vein wall open. */
  wallHeld(): boolean;
  /** The needle's circle while a pass is under way, else null. */
  passCircle(): { centreY: number; radius: number; x: number } | null;
  /** Vessel size mismatch (gameplay/vesselMismatch.ts): the right end is smaller. Default: `?vesselMismatch=1`. */
  mismatch?(): boolean;
  dilation(): string;
  /** End-to-side anastomosis (tissue/endToSide.ts). Default: `?endToSide=1`. */
  endToSide?(): boolean;
  /** End-to-side stitch feedback (gameplay/endToSideStitches.ts). */
  endToSideGrade?(): string;
  /** Each end's dilation (lumen stretch), for the size-mismatch note. */
  endDilations?(): { left: number; right: number };
  twist(): number;
  inkShown(): boolean;
  stayTension(): number;
  /** Called when a bite catches the back wall (the patency test fails later). */
  backWallCaught(): void;
}

export function microsurgeryNotes(sources: MicrosurgeryNoteSources) {
  const inScene = () => sources.microsurgery();
  const mismatch = sources.mismatch?.() ?? vesselMismatchRequested();
  return {
    vesselMode: () => {
      if (!inScene()) return '';
      const target = sources.target();
      if (target === 'vein') return sources.wallHeld() ? 'Vein held open · take the bite now · ' : 'Vein collapsed · hold the wall open with forceps counterpressure before each bite · ';
      if (target === 'diseased-artery') return 'Diseased artery: take inside-out bites that pin the plaque and intima to the wall · ';
      // End-to-side (tissue/endToSide.ts): the opening's two ends anchor the join.
      if (sources.endToSide?.() ?? endToSideRequested()) { const grade = sources.endToSideGrade?.(); return END_TO_SIDE_NOTE + (grade ? grade + ' · ' : ''); }
      return '';
    },
    dilation: () => {
      if (!inScene() || sources.target() === 'nerve') return '';
      const ends = sources.endDilations?.();
      // Size mismatch: the join opens to the small end's lumen (its size × its dilation) against the large end's.
      const match = mismatch && ends ? describeLumenMatch(endScale(-1, true) * ends.left, endScale(1, true) * ends.right) + ' · ' : '';
      return sources.dilation() + ' · ' + match;
    },
    nerve: () => {
      if (!inScene()) return '';
      const text = sources.target() === 'nerve' ? describeNerveAlignment(sources.twist()) : describeVesselTwist(sources.twist(), sources.inkShown());
      return text + ' · ';
    },
    backWall: () => {
      const circle = sources.passCircle();
      if (!inScene() || !circle) return '';
      // With a size mismatch each end's wall has its own size: the bite is checked against the end it is on.
      const vessel = endProfile(microProfile(resolveMicroTarget(sources.target())), circle.x, mismatch);
      const bite = vesselBiteNote(circle, vessel, stayShape(sources.stayTension()).height);
      if (bite.backWall) sources.backWallCaught();
      return bite.text ? bite.text + ' · ' : '';
    },
  };
}
