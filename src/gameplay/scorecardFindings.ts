/**
 * Scorecard findings (2026-12-01): turns existing metric results into good/fair/poor findings for the
 * core scorecard (scorecard.ts). The metrics are unchanged; the level is a practice target in this
 * sim, not a validated standard. One adapter per metric, added area by area.
 */
import type { PassLayer } from '../tissue/FreeNeedlePass';
import { depthVerdict, describeBiteDepths } from './biteDepth';
import { describeDeadSpace, leavesDeadSpace } from './deadSpace';
import { describeFirstPass, firstPassRate } from './firstPassRate';
import type { Finding, FindingLevel } from './scorecard';
import { describeBiteConsistency, type BiteConsistency } from './biteConsistency';
import { describeStitchOrder, type StitchOrderReview } from './stitchOrder';
import { describeBiteShapes, type BiteShape } from './biteShape';
import { describeEdgeShear, edgeShiftMm, MAX_SHIFT_MM } from './edgeShear';
import type { OpenSpan } from './gapScan';
import { AIR_KNOT_WARNING } from './airKnot';
import { TAIL_MM } from './tailLength';
import { UNEVEN_WARNING } from './unevenPull';
import { describeCrimps, type ThreadCrimpCheck } from './threadCrimp';
import { describeKnotPlacement, type KnotSide } from './knotPlacement';
import { describePulls, type PullVerdict } from './pullDirection';
import { describeWraps, type WrapPlacementCheck } from './wrapPlacement';
import type { TargetResult } from './sandboxSummary';
import type { SkillReport } from './skillAnalysis';
import { skillTier } from './skillTiers';
import { comparePlan, describePlan, PLAN_TOLERANCE_MM } from './planVsActual';
import { WOUND_ENDS } from './stitchOrder';
import { describeStitchDensity, gradeStitchDensity } from './stitchDensity';
import { describeStepOffs, STEP_OFF_MM } from './stepOff';
import { describeHealingOutlook, healingOutlook, type OutlookInput } from './healingOutlook';

/** Share of passes that must be fine for "good" and for "fair". */
export const GOOD_SHARE = 0.9;
export const FAIR_SHARE = 0.6;

export function shareLevel(share: number): FindingLevel {
  return share >= GOOD_SHARE ? 'good' : share >= FAIR_SHARE ? 'fair' : 'poor';
}

/** Inputs the adapters read: the completed passes (deepest layer and depth below the surface). */
export interface PassFindingInput {
  passes: ReadonlyArray<{ deepestLayer: PassLayer; depth: number }>;
  mmPerUnit: number;
  firstPass?: { backOuts: number; undone: number };
}

export function passFindings(input: PassFindingInput): Finding[] {
  const { passes, mmPerUnit } = input;
  if (!passes.length) return [];
  const findings: Finding[] = [];
  const inDermis = passes.filter((p) => depthVerdict(p.deepestLayer) === 'dermis').length;
  findings.push({
    metric: 'biteDepth',
    level: shareLevel(inDermis / passes.length),
    text: describeBiteDepths(passes.map((p) => ({ deepestLayer: p.deepestLayer, depthMm: p.depth * mmPerUnit }))),
  });
  const depths = passes.map((p) => p.depth);
  const clear = depths.filter((d) => !leavesDeadSpace(d)).length;
  findings.push({ metric: 'deadSpace', level: shareLevel(clear / depths.length), text: describeDeadSpace(depths, mmPerUnit) });
  if (input.firstPass) {
    const rate = firstPassRate(passes.length, input.firstPass.backOuts, input.firstPass.undone);
    if (rate !== null) {
      findings.push({
        metric: 'firstPassRate',
        level: shareLevel(rate),
        text: describeFirstPass(passes.length, input.firstPass.backOuts, input.firstPass.undone),
      });
    }
  }
  return findings;
}

/** Bite consistency: share of bites within tolerance of the median. */
export function biteConsistencyFinding(result: BiteConsistency): Finding | null {
  if (!result.bites) return null;
  return { metric: 'biteConsistency', level: shareLevel((result.bites - result.outliers.length) / result.bites), text: describeBiteConsistency(result) };
}

/** Stitch order: share of stitches that halved the largest gap. */
export function stitchOrderFinding(review: StitchOrderReview): Finding | null {
  if (!review.total) return null;
  return { metric: 'stitchOrder', level: shareLevel(review.followed / review.total), text: describeStitchOrder(review) };
}

/** Bite shape: share of flask-shaped bites. */
export function biteShapeFinding(shapes: readonly BiteShape[]): Finding | null {
  if (!shapes.length) return null;
  return { metric: 'biteShape', level: shareLevel(shapes.filter((s) => s === 'flask').length / shapes.length), text: describeBiteShapes(shapes) };
}

/** Edge shear: share of passes that keep the wound line within MAX_SHIFT_MM. */
export function edgeShearFinding(passes: ReadonlyArray<{ entryEdgeMm: number; exitEdgeMm: number | null }>): Finding | null {
  const done = passes.filter((p) => p.exitEdgeMm !== null);
  if (!done.length) return null;
  const centred = done.filter((p) => Math.abs(edgeShiftMm(p.entryEdgeMm, p.exitEdgeMm!)) <= MAX_SHIFT_MM).length;
  return { metric: 'edgeShear', level: shareLevel(centred / done.length), text: describeEdgeShear(passes) };
}

/** Healing outlook (illustrative): no issues good, one fair, more poor. */
export function healingOutlookFinding(input: OutlookInput): Finding | null {
  const result = healingOutlook(input);
  if (!result) return null;
  const level: FindingLevel = result.issues.length === 0 ? 'good' : result.issues.length === 1 ? 'fair' : 'poor';
  return { metric: 'healingOutlook', level, text: describeHealingOutlook(input) };
}

/** Step-off: share of tied stitches whose edges are level within STEP_OFF_MM. */
export function stepOffFinding(sites: ReadonlyArray<{ mismatch?: number }>, mmPerUnit: number): Finding | null {
  if (!sites.length) return null;
  const level = sites.filter((site) => Math.abs(site.mismatch ?? 0) * mmPerUnit <= STEP_OFF_MM).length;
  return { metric: 'stepOff', level: shareLevel(level / sites.length), text: describeStepOffs(sites) };
}

/** Stitch density: share of gaps whose spacing matches the suggestion for the site's tension. */
export function stitchDensityFinding(stitchZ: readonly number[], siteTension: number, mmPerUnit: number): Finding | null {
  const gaps = gradeStitchDensity(stitchZ, siteTension, mmPerUnit);
  if (!gaps.length) return null;
  const matched = gaps.filter((g) => g.matched).length;
  return { metric: 'stitchDensity', level: shareLevel(matched / gaps.length), text: describeStitchDensity(stitchZ, siteTension, mmPerUnit) };
}

/** Gap scan: share of the wound length whose edges meet. */
export function gapScanFinding(open: readonly OpenSpan[], mmPerUnit: number, ends: { min: number; max: number } = WOUND_ENDS): Finding {
  const openLength = open.reduce((sum, span) => sum + (span.to - span.from), 0);
  const closedShare = 1 - openLength / (ends.max - ends.min);
  const widestMm = Math.max(0, ...open.map((span) => span.widest)) * mmPerUnit;
  const text = open.length
    ? `Gap scan: ${open.length} open stretch${open.length === 1 ? '' : 'es'}, widest ${widestMm.toFixed(1)} mm`
    : 'Gap scan: edges meet along the whole wound';
  return { metric: 'gapScan', level: shareLevel(closedShare), text };
}

/** Site targets: share of the site-tuned Sandbox targets met (unmeasured targets are left out). */
export function siteTargetsFinding(results: readonly TargetResult[]): Finding | null {
  const measured = results.filter((r) => r.met !== null);
  if (!measured.length) return null;
  const missed = measured.filter((r) => !r.met);
  const text = missed.length
    ? `Site targets: ${measured.length - missed.length}/${measured.length} met · missed ${missed.slice(0, 3).map((r) => r.label).join(', ')}`
    : `Site targets: all ${measured.length} met`;
  return { metric: 'siteTargets', level: shareLevel((measured.length - missed.length) / measured.length), text };
}

/** Plan vs actual: share of planned spots hit within PLAN_TOLERANCE_MM (no plan: no finding). */
export function planFinding(plannedZ: readonly number[], actualZ: readonly number[]): Finding | null {
  if (!plannedZ.length || !actualZ.length) return null;
  const hits = comparePlan(plannedZ, actualZ).offsetsMm.filter((o) => o !== null && o <= PLAN_TOLERANCE_MM).length;
  return { metric: 'planVsActual', level: shareLevel(hits / plannedZ.length), text: describePlan(plannedZ, actualZ) };
}

/** Pull direction: share of seated throws pulled straight across the wound (current knot). */
export function pullFinding(verdicts: readonly PullVerdict[]): Finding | null {
  if (!verdicts.length) return null;
  return { metric: 'pullDirection', level: shareLevel(verdicts.filter((v) => v === 'across').length / verdicts.length), text: describePulls(verdicts) };
}

/** Wrap placement: wraps made far out or slipping off in the current knot (none good, one fair). */
export function wrapFinding(check: Pick<WrapPlacementCheck, 'wraps' | 'farWraps' | 'slips'>): Finding | null {
  const text = describeWraps(check as WrapPlacementCheck);
  if (!text) return null;
  const problems = check.farWraps + check.slips;
  return { metric: 'wrapPlacement', level: problems === 0 ? 'good' : problems === 1 ? 'fair' : 'poor', text };
}

/** Air knot in the current knot (only once a second throw is down). */
export function airKnotFinding(flagged: boolean): Finding {
  return flagged
    ? { metric: 'airKnot', level: 'poor', text: AIR_KNOT_WARNING }
    : { metric: 'airKnot', level: 'good', text: 'Air knot: none · first throw seated' };
}

/** Knot placement: share of knots off the incision; knots on both sides are at best fair. */
export function knotPlacementFinding(sides: readonly KnotSide[]): Finding | null {
  if (!sides.length) return null;
  const off = sides.filter((s) => s !== 'on the incision').length;
  const bothSides = sides.includes('left') && sides.includes('right');
  let level = shareLevel(off / sides.length);
  if (bothSides && level === 'good') level = 'fair';
  return { metric: 'knotPlacement', level, text: describeKnotPlacement(sides) };
}

/** Count of episodes to a level: none good, one fair, more poor. */
export function countLevel(count: number): FindingLevel {
  return count === 0 ? 'good' : count === 1 ? 'fair' : 'poor';
}

/** Uneven pull episodes in the current knot (call while a knot is being tied). */
export function unevenPullFinding(episodes: number): Finding {
  return { metric: 'unevenPull', level: countLevel(episodes), text: episodes ? `${UNEVEN_WARNING} (${episodes}×)` : 'Strand pull: both ends pulled evenly' };
}

/** Crimping grips on the thread in the current knot. */
export function threadCrimpFinding(check: Pick<ThreadCrimpCheck, 'crimps'>): Finding {
  return { metric: 'threadCrimp', level: countLevel(check.crimps), text: describeCrimps(check as ThreadCrimpCheck) || 'Thread grip: no crimping grips' };
}

/** Tail length: share of cut tails within TAIL_MM (this session). */
export function tailLengthFinding(tailsMm: readonly number[]): Finding | null {
  if (!tailsMm.length) return null;
  const ok = tailsMm.filter((mm) => mm >= TAIL_MM.min && mm <= TAIL_MM.max).length;
  const off = tailsMm.length - ok;
  const text = `Tails: ${ok}/${tailsMm.length} within ${TAIL_MM.min}–${TAIL_MM.max} mm${off ? ` · last ${tailsMm[tailsMm.length - 1].toFixed(0)} mm` : ''}`;
  return { metric: 'tailLength', level: shareLevel(ok / tailsMm.length), text };
}

/** Stitch outcome: share of tied stitches whose knot is rated secure (stitchOutcome.ts). */
export function stitchOutcomeFinding(stitches: number, secureKnots: number): Finding | null {
  if (!stitches) return null;
  return { metric: 'stitchOutcome', level: shareLevel(secureKnots / stitches), text: `Knot security: ${secureKnots}/${stitches} secure` };
}

const percent = (share: number) => `${Math.round(share * 100)}%`;

/** Crush: share of tissue-holding time with the forceps jaws not squeezed shut. */
export function crushFinding(crushShare: number | null): Finding | null {
  if (crushShare === null) return null;
  return { metric: 'crushScore', level: shareLevel(1 - crushShare), text: `Tissue grip: crushing ${percent(crushShare)} of holding time` };
}

/** Rotation: share of needle-in-tissue time spent rotating along the curve rather than pushing. */
export function rotationFinding(rotatingShare: number | null): Finding | null {
  if (rotatingShare === null) return null;
  return { metric: 'rotationScore', level: shareLevel(rotatingShare), text: `Needle drive: rotating ${percent(rotatingShare)} of the time in tissue` };
}

/** Edge presentation: share of needle entries made with the edge everted by the forceps. */
export function edgePresentationFinding(counts: Record<string, number>): Finding | null {
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  if (!total) return null;
  return { metric: 'edgePresentation', level: shareLevel((counts.everted ?? 0) / total), text: `Edge presentation: ${counts.everted ?? 0}/${total} entries with the edge everted` };
}

/** A count of events this session to a finding (none good, one fair, more poor). */
export function countFinding(metric: string, count: number, label: string): Finding {
  return { metric, level: countLevel(count), text: `${label}: ${count}` };
}

/** Motion (Skill Analysis): the worst of the smoothness, accuracy and jaws-control tiers; gold or
 * silver good, bronze fair, below bronze poor. */
export function motionFinding(report: SkillReport | undefined): Finding | null {
  if (!report) return null;
  const labels = ['Smoothness', 'Accuracy', 'Jaws control'];
  const rank = { gold: 3, silver: 2, bronze: 1 } as const;
  const measured = labels.filter((label) => {
    const value = label === 'Smoothness' ? report.smoothness : label === 'Accuracy' ? report.accuracyMm : report.jawsControl;
    return value !== null && value !== undefined;
  });
  if (!measured.length) return null;
  const tiers = measured.map((label) => ({ label, tier: skillTier(label, report) }));
  const worst = tiers.reduce((a, b) => ((a.tier ? rank[a.tier] : 0) <= (b.tier ? rank[b.tier] : 0) ? a : b));
  const level: FindingLevel = !worst.tier ? 'poor' : worst.tier === 'bronze' ? 'fair' : 'good';
  return { metric: 'skillAnalysis', level, text: `Motion: weakest is ${worst.label} (${worst.tier ?? 'below bronze'})` };
}

/** Knot time against the trainee's own best in this browser: within this share of it is good, within
 * the second fair (Lance did not set a fixed target; personal best chosen 2026-12-01, changeable). */
export const KNOT_TIME_GOOD = 1.1;
export const KNOT_TIME_FAIR = 1.25;

export function knotTimeFinding(lastSeconds: number | null, bestSeconds: number | null): Finding | null {
  if (lastSeconds === null || bestSeconds === null) return null;
  const ratio = lastSeconds / bestSeconds;
  const level: FindingLevel = ratio <= KNOT_TIME_GOOD ? 'good' : ratio <= KNOT_TIME_FAIR ? 'fair' : 'poor';
  return { metric: 'knotTimer', level, text: `Knot time: ${lastSeconds.toFixed(1)} s (best ${bestSeconds.toFixed(1)} s)` };
}
