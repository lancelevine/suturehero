/**
 * Tip stitch for a generated or fixed stellate wound (roadmap complex-wound follow-up, 2026-12-07). The flaps
 * between neighbouring limbs all meet at the centre; a tip (corner) stitch passes horizontally through every flap
 * tip in the dermis and enters and leaves the skin away from the tips, so the tips sit flush without being
 * strangled. Graded from the needle's path: which tips it caught at dermal depth, and whether it punctured a tip
 * where it entered or left the skin. Millimetres on the skin; approximate practice feedback, not validated.
 */
import type { WoundLayout } from '../tissue/woundLayout';

/** Each flap's tip sits this far into its wedge from the centre (mm). */
export const TIP_INSET_MM = 2;
/** The path catches a tip when it passes within this distance of it (mm). */
export const TIP_REACH_MM = 1.5;
/** An entry or exit closer than this to a tip punctures that tip's skin (mm). */
export const TIP_PUNCTURE_MM = 2;
/** A pass counts as a tip-stitch attempt when its path comes within this distance of the centre (mm). */
export const TIP_ATTEMPT_MM = 5;

export interface PathPoint { x: number; z: number; depthMm: number }

/** Flap tips of a stellate layout (one per wedge between neighbouring limbs), or none for other wounds. */
export function flapTips(layout: WoundLayout): { x: number; z: number }[] {
  const starts = layout.limbs.map(({ points }) => points[0]);
  const shared = layout.limbs.length > 1 && starts.every(([x, z]) => Math.hypot(x - starts[0][0], z - starts[0][1]) < 1e-6);
  if (!shared) return [];
  const [cx, cz] = starts[0];
  // Direction of each limb from the centre (a few mm out, past the first wander), sorted round the centre.
  const angles = layout.limbs
    .map(({ points }) => {
      const probe = points[Math.min(3, points.length - 1)];
      return Math.atan2(probe[0] - cx, probe[1] - cz);
    })
    .sort((a, b) => a - b);
  return angles.map((angle, k) => {
    const next = k + 1 < angles.length ? angles[k + 1] : angles[0] + 2 * Math.PI;
    const bisector = (angle + next) / 2;
    return { x: cx + Math.sin(bisector) * TIP_INSET_MM, z: cz + Math.cos(bisector) * TIP_INSET_MM };
  });
}

export interface TipStitchGrade {
  tips: number;
  /** Tips the path passed through at dermal depth. */
  caught: number;
  /** Tips whose skin the entry or exit punctured. */
  punctured: number;
}

/**
 * `path`: the needle path of every pass near the centre (a tip stitch takes several bites, one per flap or two);
 * `skinPoints`: where those passes entered and left the skin. `dermisMm`: the dermis as depth below the skin (mm).
 * Null when no pass went near the centre.
 */
export function gradeTipStitch(layout: WoundLayout, path: readonly PathPoint[], skinPoints: readonly { x: number; z: number }[], dermisMm: { top: number; bottom: number }): TipStitchGrade | null {
  const tips = flapTips(layout);
  if (!tips.length || !path.length) return null;
  const [cx, cz] = layout.limbs[0].points[0];
  if (Math.min(...path.map((p) => Math.hypot(p.x - cx, p.z - cz))) > TIP_ATTEMPT_MM) return null;
  const caught = tips.filter((tip) => path.some((p) => Math.hypot(p.x - tip.x, p.z - tip.z) <= TIP_REACH_MM && p.depthMm >= dermisMm.top && p.depthMm <= dermisMm.bottom)).length;
  const punctured = tips.filter((tip) => skinPoints.some((e) => Math.hypot(e.x - tip.x, e.z - tip.z) < TIP_PUNCTURE_MM)).length;
  return { tips: tips.length, caught, punctured };
}

export function describeTipStitch(grade: TipStitchGrade) {
  if (grade.caught === grade.tips && !grade.punctured) return `Tip stitch: through all ${grade.tips} flap tips in the dermis, skin entered away from the tips · good`;
  const fixes: string[] = [];
  if (grade.caught < grade.tips) fixes.push(`caught ${grade.caught} of ${grade.tips} flap tips: pass horizontally through each tip at dermal depth`);
  if (grade.punctured) fixes.push('enter and leave the skin away from the tips (do not puncture a tip)');
  return `Tip stitch: ${fixes.join(' · ')}`;
}
