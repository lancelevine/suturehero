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
