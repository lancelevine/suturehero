/**
 * End-to-side stitch order and spacing (roadmap, step 2 2026-12-07, with `?endToSide=1`, tissue/endToSide.ts).
 * Each saved stitch is placed on the arteriotomy edge by its angle around the opening (0 at the toe, π at the
 * heel, upper side between). Graded on: the first two stitches tacking the heel and toe, and how evenly the rest
 * fill the upper and lower sides (largest gap over the even gap). Angles in radians; approximate teaching
 * feedback, not validated.
 */
import { ARTERIOTOMY_LENGTH, arteriotomyEdge, openingHalfHeight, recipientOf, type DonorProfile } from '../tissue/endToSide';
import { BITE_TO_WALL, SIDE_MATCH } from './vesselBite';

/** A stitch within this angle of the heel or toe counts as tacking it (radians, ≈ 20°). */
export const CORNER_REACH = 0.35;
/** A side's spacing is even when its largest gap is at most this many times the even gap. */
export const EVEN_GAP_RATIO = 1.5;

/** Angle of a point around the arteriotomy (0 toe, π heel; upper side 0..π, lower side −π..0). */
export function edgeAngle(point: { y: number; z: number }, donor: DonorProfile) {
  return Math.atan2((point.y - donor.centerY) / openingHalfHeight(donor), point.z / (donor.outerRadius * ARTERIOTOMY_LENGTH));
}

/** Angle of a donor-side point about the donor's axis, in the vessel frame's convention (scene/PatencyFlow.ts surfacePoint). */
export function donorAngle(point: { y: number; z: number }, centerY: number) {
  return Math.atan2(-point.z, point.y - centerY);
}

const nearAngle = (a: number, target: number) => Math.abs(Math.atan2(Math.sin(a - target), Math.cos(a - target))) <= CORNER_REACH;

export interface EndToSideGrade {
  stitches: number;
  heelAndToeFirst: boolean;
  /** Largest gap on each side over the even gap for its stitch count (1 = perfectly even); null with no side stitches. */
  upperSpread: number | null;
  lowerSpread: number | null;
}

/** Largest gap between the corners and a side's stitches, over the even gap. */
function spread(angles: number[]) {
  if (!angles.length) return null;
  const stops = [0, ...angles.map(Math.abs).sort((a, b) => a - b), Math.PI];
  let largest = 0;
  for (let i = 1; i < stops.length; i++) largest = Math.max(largest, stops[i] - stops[i - 1]);
  return largest / (Math.PI / (angles.length + 1));
}

export function gradeEndToSide(angles: readonly number[]): EndToSideGrade | null {
  if (!angles.length) return null;
  const [first, second] = angles;
  const heelAndToeFirst = second !== undefined && ((nearAngle(first, 0) && nearAngle(second, Math.PI)) || (nearAngle(first, Math.PI) && nearAngle(second, 0)));
  const rest = angles.filter((a) => !nearAngle(a, 0) && !nearAngle(a, Math.PI));
  return { stitches: angles.length, heelAndToeFirst, upperSpread: spread(rest.filter((a) => a > 0)), lowerSpread: spread(rest.filter((a) => a < 0)) };
}

export function describeEndToSide(grade: EndToSideGrade | null) {
  if (!grade) return '';
  const parts = [`End-to-side: ${grade.stitches} stitch${grade.stitches === 1 ? '' : 'es'}`];
  if (grade.stitches >= 2) parts.push(grade.heelAndToeFirst ? 'heel and toe first ✓' : 'tack the heel and toe with the first two stitches');
  for (const [name, value] of [['upper', grade.upperSpread], ['lower', grade.lowerSpread]] as const) {
    if (value !== null) parts.push(value <= EVEN_GAP_RATIO ? `${name} side even ✓` : `${name} side has a wide gap · fill it`);
  }
  return parts.join(' · ');
}

type Point = { x: number; y: number; z: number };

/**
 * End-to-side bite (gameplay/vesselBite.ts measures across the end-to-end gap): the donor side from the donor's
 * cut end (x = −gap/2), the recipient side from the nearest point of the arteriotomy edge, each over its own wall
 * thickness. Same targets as end-to-end: about 2× wall, both sides equal. Approximate.
 */
export function endToSideBite(donorPoint: Point, recipientPoint: Point, donor: DonorProfile) {
  const recipient = recipientOf(donor);
  const donorSide = (Math.abs(donorPoint.x) - donor.gap / 2) / (donor.outerRadius - donor.innerRadius);
  let nearest = Infinity;
  for (const edge of arteriotomyEdge(donor)) nearest = Math.min(nearest, Math.hypot(edge.x - recipientPoint.x, edge.y - recipientPoint.y, edge.z - recipientPoint.z));
  const recipientSide = nearest / (recipient.outerRadius - recipient.innerRadius);
  const ratio = (donorSide + recipientSide) / 2;
  const matched = Math.abs(donorSide - recipientSide) <= SIDE_MATCH * Math.max(donorSide, recipientSide);
  return { ratio, matched, good: ratio >= BITE_TO_WALL.min && ratio <= BITE_TO_WALL.max && matched };
}
