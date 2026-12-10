import { WOUND_ENDS } from './stitchOrder';
import type { Finding } from './scorecard';

/**
 * Dog-ears at the wound ends (Lance, 2026-12-05; `?dogEars=1`). Excess skin that bunches at an end of
 * a closure into a standing cone. Estimated per end (scene units of "excess"), from:
 *  - a short ellipse: below the usual 3:1, the edges are too long for the wound (`?wound=dogear` is
 *    a 2:1 ellipse for practice);
 *  - the last gap before the end being much longer than the average stitch spacing;
 *  - uneven steps between the two edges, summed toward that end.
 * Each stitch within END_ZONE of the end takes up TAKEUP_PER_STITCH, so the trainer is "sew it flat":
 * add stitches near the end, closer together, until the cone is gone. Illustrative model, not
 * validated; shown as a note and a cone, and scored under Closure result (Lance 2026-12-05):
 * good when every end is flat, fair up to FAIR_DOG_EAR_EXCESS, poor beyond (graded on the worst end).
 * Any wound (dogEarSites, build 0.452): the straight wound has its two ends; a generated wound is measured per
 * limb along its own cut in the wound chart, with only the outer tip of each stellate limb counted (the centre is a
 * tip to close, not a free end). A limb is scored only once it has a stitch; until every limb has one, no grade.
 */
/** The dog-ear trainer's ellipse (`?wound=dogear`): shorter than usual, so both ends bunch. */
export const DOG_EAR_TRAINER_RATIO = 2;
/** Usual ellipse length : width for a flat closure. */
export const FLAT_ELLIPSE_RATIO = 3;
/** Excess at each end per unit the ellipse ratio falls short of FLAT_ELLIPSE_RATIO (scene units). */
export const SHORT_ELLIPSE_EXCESS = 0.08;
/** Share of the end gap beyond the average spacing that ends up as excess. */
export const END_GAP_SHARE = 0.25;
/** Stitches whose centre is within this of the end (scene units, ≈ 11 mm) flatten its dog-ear. */
export const END_ZONE = 0.4;
/** Excess each stitch in the end zone takes up (scene units). */
export const TAKEUP_PER_STITCH = 0.05;
/** Worst end's excess up to this is a fair (small) dog-ear in the scorecard (scene units, ≈ 1.6 mm). */
export const FAIR_DOG_EAR_EXCESS = 0.06;
/** Excess below this counts as flat (scene units, ≈ 0.5 mm). */
export const FLAT_EXCESS = 0.02;

type Pass = { entry: { x: number; z: number }; exit: { x: number; z: number } | null };

export interface DogEarInput {
  passes: readonly Pass[];
  /** Ellipse length : width, or null for a straight cut (no ellipse excess). */
  ellipseRatio: number | null;
  ends?: { min: number; max: number };
}

export interface DogEarEnd {
  /** Remaining excess (scene units); 0 when flat. */
  excess: number;
  /** Stitches in the end zone. */
  endStitches: number;
}

export function dogEarRequested(search: string = (globalThis as { location?: { search?: string } }).location?.search ?? '') {
  const params = new URLSearchParams(search);
  return params.get('dogEars') === '1' || params.get('wound') === 'dogear';
}

/** Stitch centres along the wound for completed crossing passes, sorted. */
function stitchCentres(passes: readonly Pass[]) {
  return passes
    .filter((p) => p.exit && Math.sign(p.entry.x) !== Math.sign(p.exit.x))
    .map((p) => ({ z: (p.entry.z + p.exit!.z) / 2, skew: p.exit!.z - p.entry.z }))
    .sort((a, b) => a.z - b.z);
}

/** Completed passes that cross the wound: the stitches the dog-ear model counts. */
export function crossingStitchCount(passes: readonly Pass[]) {
  return stitchCentres(passes).length;
}

export function dogEars(input: DogEarInput): { near: DogEarEnd; far: DogEarEnd } {
  const ends = input.ends ?? WOUND_ENDS;
  const stitches = stitchCentres(input.passes);
  const length = ends.max - ends.min;
  const ellipseExcess = input.ellipseRatio === null ? 0 : Math.max(0, FLAT_ELLIPSE_RATIO - input.ellipseRatio) * SHORT_ELLIPSE_EXCESS;
  const meanSpacing = length / (stitches.length + 1);
  const skewTotal = stitches.reduce((sum, s) => sum + s.skew, 0);
  const end = (z: number, side: 1 | -1): DogEarEnd => {
    const nearest = stitches.length ? (side < 0 ? stitches[0].z : stitches.at(-1)!.z) : (ends.min + ends.max) / 2;
    const endGap = Math.abs(z - nearest);
    const gapExcess = stitches.length ? Math.max(0, endGap - meanSpacing) * END_GAP_SHARE : 0;
    // Uneven steps push the extra edge length toward the end the skew points at.
    const skewExcess = Math.max(0, side * skewTotal) / 2;
    const endStitches = stitches.filter((s) => Math.abs(s.z - z) <= END_ZONE).length;
    const raw = ellipseExcess + gapExcess + skewExcess;
    const excess = Math.max(0, raw - endStitches * TAKEUP_PER_STITCH);
    return { excess: excess < FLAT_EXCESS ? 0 : excess, endStitches };
  };
  return { near: end(ends.min, -1), far: end(ends.max, 1) };
}

export function describeDogEars(result: { near: DogEarEnd; far: DogEarEnd }, mmPerUnit: number, stitchCount: number) {
  if (!stitchCount) return 'Dog-ears: close the wound, then check both ends lie flat · add stitches near an end to flatten a cone';
  const label = (name: string, e: DogEarEnd) => (e.excess ? `${name} end: dog-ear (${(e.excess * mmPerUnit).toFixed(1)} mm excess) · add a stitch close to the end` : `${name} end flat`);
  return `Dog-ears: ${label('near', result.near)} · ${label('far', result.far)}`;
}

/** Scorecard finding for the dog-ears (null before any stitch crosses the wound). */
export function dogEarFinding(result: { near: DogEarEnd; far: DogEarEnd }, mmPerUnit: number, stitchCount: number): Finding | null {
  if (!stitchCount) return null;
  const worst = Math.max(result.near.excess, result.far.excess);
  const level = worst === 0 ? 'good' : worst <= FAIR_DOG_EAR_EXCESS ? 'fair' : 'poor';
  const text = worst === 0 ? 'Both wound ends flat' : `Dog-ear: ${(worst * mmPerUnit).toFixed(1)} mm excess at an end`;
  return { metric: 'dogEar', level, text };
}

/** One free wound end on any wound (unified wound model): where it is and its dog-ear. */
export interface DogEarSite extends DogEarEnd {
  /** Limb the end belongs to (0 on the straight wound). */
  limb: number;
  /** World position of the end on the skin (scene units). */
  world: { x: number; z: number };
  /** False while the end's limb has no crossing stitch yet (its excess is then not yet known, shown as 0). */
  stitched: boolean;
}

interface ChartLike {
  readonly straight: boolean;
  readonly limbVRanges: readonly (readonly [number, number])[];
  toWound(x: number, z: number): { u: number; v: number; limb: number };
  toWoundOnLimb(x: number, z: number, limb: number): { u: number; v: number; limb: number };
  toWorld(u: number, v: number): { x: number; z: number };
}

/**
 * Dog-ears at every free end of the wound. The straight wound has two ends (WOUND_ENDS). A generated wound is
 * measured per limb in the wound chart: each limb's stitches (by the limb under the stitch's middle) against that
 * limb's own ends. A stellate limb's first point is the shared centre, which is a tip to close, not a free end,
 * so only its outer end counts. The short-ellipse excess (ellipse exercise, dog-ear trainer) applies to every free end.
 */
export function dogEarSites(chart: ChartLike, passes: readonly Pass[], ellipseRatio: number | null, stellate: boolean): DogEarSite[] {
  if (chart.straight || !chart.limbVRanges.length) {
    const r = dogEars({ passes, ellipseRatio });
    const stitched = crossingStitchCount(passes) > 0;
    return [
      { ...r.near, limb: 0, world: chart.toWorld(0, WOUND_ENDS.min), stitched },
      { ...r.far, limb: 0, world: chart.toWorld(0, WOUND_ENDS.max), stitched },
    ];
  }
  const sites: DogEarSite[] = [];
  chart.limbVRanges.forEach(([start, end], limb) => {
    const onLimb = passes.flatMap((p) => {
      if (!p.exit) return [];
      const middle = chart.toWound((p.entry.x + p.exit.x) / 2, (p.entry.z + p.exit.z) / 2);
      if (middle.limb !== limb) return [];
      const a = chart.toWoundOnLimb(p.entry.x, p.entry.z, limb);
      const b = chart.toWoundOnLimb(p.exit.x, p.exit.z, limb);
      return [{ entry: { x: a.u, z: a.v }, exit: { x: b.u, z: b.v } }];
    });
    const stitched = crossingStitchCount(onLimb) > 0;
    const r = dogEars({ passes: onLimb, ellipseRatio, ends: { min: start, max: end } });
    const shown = (e: DogEarEnd) => (stitched ? e : { ...e, excess: 0 });
    if (!stellate) sites.push({ ...shown(r.near), limb, world: chart.toWorld(0, start), stitched });
    sites.push({ ...shown(r.far), limb, world: chart.toWorld(0, end), stitched });
  });
  return sites;
}

/** Instruction text for dog-ears on any wound. */
export function describeDogEarSites(sites: readonly DogEarSite[], mmPerUnit: number, stitchCount: number) {
  if (sites.length === 2 && sites.every((s) => s.limb === 0)) return describeDogEars({ near: sites[0], far: sites[1] }, mmPerUnit, stitchCount);
  if (!stitchCount) return 'Dog-ears: close the wound, then check every end lies flat · add stitches near an end to flatten a cone';
  const open = sites.filter((s) => !s.stitched).length;
  if (open) return `Dog-ears: ${open} of ${sites.length} ends on limbs not stitched yet · close every limb, then check the ends lie flat`;
  const raised = sites.filter((s) => s.excess > 0);
  if (!raised.length) return `Dog-ears: all ${sites.length} ends flat`;
  const worst = Math.max(...raised.map((s) => s.excess));
  return `Dog-ears: ${raised.length} of ${sites.length} ends raised (worst ${(worst * mmPerUnit).toFixed(1)} mm excess) · add a stitch close to each cone`;
}

/** Scorecard finding for dog-ears on any wound: graded on the worst end, as dogEarFinding. */
export function dogEarSitesFinding(sites: readonly DogEarSite[], mmPerUnit: number, stitchCount: number): Finding | null {
  if (!sites.length || sites.some((s) => !s.stitched)) return null;
  if (sites.length === 2 && sites.every((s) => s.limb === 0)) return dogEarFinding({ near: sites[0], far: sites[1] }, mmPerUnit, stitchCount);
  const worst = sites.reduce((a, b) => (b.excess > a.excess ? b : a));
  const finding = dogEarFinding({ near: worst, far: { excess: 0, endStitches: 0 } }, mmPerUnit, stitchCount);
  return finding && worst.excess === 0 ? { ...finding, text: `All ${sites.length} wound ends flat` } : finding;
}
