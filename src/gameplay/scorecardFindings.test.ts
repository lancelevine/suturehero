import { describe, expect, it } from 'vitest';
import { TISSUE_LAYERS } from '../tissue/anatomy';
import { buildScorecard } from './scorecard';
import { suggestedSpacingMm } from './stitchDensity';
import { knotTimeFinding, motionFinding } from './scorecardFindings';
import { countFinding, crushFinding, edgePresentationFinding, rotationFinding, stitchOutcomeFinding, tailLengthFinding } from './scorecardFindings';
import { airKnotFinding, countLevel, knotPlacementFinding, threadCrimpFinding, unevenPullFinding } from './scorecardFindings';
import { gapScanFinding, planFinding, pullFinding, siteTargetsFinding, wrapFinding } from './scorecardFindings';
import { FindingRegistry } from './findingRegistry';
import { biteConsistencyFinding, biteShapeFinding, edgeShearFinding, healingOutlookFinding, passFindings, shareLevel, stepOffFinding, stitchDensityFinding, stitchOrderFinding } from './scorecardFindings';

describe('scorecard findings', () => {
  it('grades a share of fine passes', () => {
    expect(shareLevel(1)).toBe('good');
    expect(shareLevel(0.7)).toBe('fair');
    expect(shareLevel(0.2)).toBe('poor');
  });

  it('turns passes into bite depth, dead space and first-pass findings', () => {
    const deep = TISSUE_LAYERS.epidermis.top - TISSUE_LAYERS.dermis.bottom;
    const passes = [
      { deepestLayer: 'dermis' as const, depth: deep },
      { deepestLayer: 'dermis' as const, depth: deep },
      { deepestLayer: 'epidermis' as const, depth: 0.001 },
    ];
    const findings = passFindings({ passes, mmPerUnit: 10, firstPass: { backOuts: 0, undone: 0 } });
    expect(findings.map((f) => [f.metric, f.level])).toEqual([
      ['biteDepth', 'fair'],
      ['deadSpace', 'fair'],
      ['firstPassRate', 'good'],
    ]);
    const bite = buildScorecard(findings).find((c) => c.domain === 'Bite placement')!;
    expect(bite.worst?.metric).toBe('biteDepth');
    expect(passFindings({ passes: [], mmPerUnit: 10 })).toEqual([]);
  });

  it('grades bite consistency, stitch order, bite shape and edge shear', () => {
    expect(biteConsistencyFinding({ medianMm: 4, bites: 10, outliers: [] })!.level).toBe('good');
    expect(biteConsistencyFinding({ medianMm: null, bites: 0, outliers: [] })).toBeNull();
    expect(stitchOrderFinding({ followed: 1, total: 4, firstMiss: 2 })!.level).toBe('poor');
    expect(biteShapeFinding(['flask', 'flask', 'straight'])!.level).toBe('fair');
    expect(edgeShearFinding([{ entryEdgeMm: 4, exitEdgeMm: 4 }, { entryEdgeMm: 4, exitEdgeMm: null }])!.level).toBe('good');
    expect(edgeShearFinding([{ entryEdgeMm: 6, exitEdgeMm: 2 }])!.level).toBe('poor');
  });

  it('grades the healing outlook by its number of issues', () => {
    expect(healingOutlookFinding({ reviews: [], spacingMm: [] })).toBeNull();
    expect(healingOutlookFinding({ reviews: [['Edges everted']], spacingMm: [] })!.level).toBe('good');
    expect(healingOutlookFinding({ reviews: [['gap open', 'inverted']], spacingMm: [] })!.level).toBe('poor');
  });

  it('grades step-offs by the share of level stitches', () => {
    expect(stepOffFinding([], 10)).toBeNull();
    expect(stepOffFinding([{ mismatch: 0 }, { mismatch: 0.01 }], 10)!.level).toBe('good');
    expect(stepOffFinding([{ mismatch: 0 }, { mismatch: 0.2 }], 10)!.level).toBe('poor');
  });

  it('grades stitch density by the share of matched gaps', () => {
    expect(stitchDensityFinding([0], 1, 10)).toBeNull();
    const gapUnits = suggestedSpacingMm(0, 1) / 10;
    expect(stitchDensityFinding([-gapUnits / 2, gapUnits / 2], 1, 10)!.level).toBe('good');
    expect(stitchDensityFinding([0, gapUnits * 3], 1, 10)!.level).toBe('poor');
  });

  it('grades the gap scan by the share of the wound that is closed', () => {
    expect(gapScanFinding([], 10).level).toBe('good');
    const finding = gapScanFinding([{ from: -1.1, to: 0, widest: 0.1 }], 10);
    expect(finding.level).toBe('poor');
    expect(finding.text).toContain('widest 1.0 mm');
  });

  it('grades site targets and plan vs actual', () => {
    expect(siteTargetsFinding([{ label: 'Bite', met: null, detail: '' }])).toBeNull();
    const targets = siteTargetsFinding([{ label: 'Bite', met: true, detail: '' }, { label: 'Tears', met: false, detail: '' }])!;
    expect(targets.level).toBe('poor');
    expect(targets.text).toContain('missed Tears');
    expect(planFinding([], [0])).toBeNull();
    expect(planFinding([0, 0.5], [0, 0.5])!.level).toBe('good');
    expect(planFinding([0, 0.5], [0.9])!.level).toBe('poor');
  });

  it('grades pulls and wraps, and collects registered findings', () => {
    expect(pullFinding([])).toBeNull();
    expect(pullFinding(['across', 'across', 'upward'])!.level).toBe('fair');
    expect(wrapFinding({ wraps: 0, farWraps: 0, slips: 0 })).toBeNull();
    expect(wrapFinding({ wraps: 2, farWraps: 1, slips: 1 })!.level).toBe('poor');
    const registry = new FindingRegistry().register(() => null).register(() => pullFinding(['across']));
    expect(registry.collect().map((f) => f.metric)).toEqual(['pullDirection']);
  });

  it('grades air knots and knot placement', () => {
    expect(airKnotFinding(true).level).toBe('poor');
    expect(airKnotFinding(false).level).toBe('good');
    expect(knotPlacementFinding([])).toBeNull();
    expect(knotPlacementFinding(['left', 'left'])!.level).toBe('good');
    expect(knotPlacementFinding(['left', 'right'])!.level).toBe('fair');
    expect(knotPlacementFinding(['on the incision', 'left'])!.level).toBe('poor');
  });

  it('grades uneven pulls and thread crimps by count', () => {
    expect(countLevel(0)).toBe('good');
    expect(unevenPullFinding(1).level).toBe('fair');
    expect(threadCrimpFinding({ crimps: 3 }).level).toBe('poor');
    expect(threadCrimpFinding({ crimps: 0 }).text).toContain('no crimping');
  });

  it('grades cut tails by the share in range', () => {
    expect(tailLengthFinding([])).toBeNull();
    expect(tailLengthFinding([5, 6])!.level).toBe('good');
    expect(tailLengthFinding([5, 20])!.text).toContain('1/2 within');
  });

  it('grades knot security across tied stitches', () => {
    expect(stitchOutcomeFinding(0, 0)).toBeNull();
    expect(stitchOutcomeFinding(4, 4)!.level).toBe('good');
    expect(stitchOutcomeFinding(4, 1)!.level).toBe('poor');
  });

  it('grades tissue handling and counted events', () => {
    expect(crushFinding(null)).toBeNull();
    expect(crushFinding(0.05)!.level).toBe('good');
    expect(rotationFinding(0.5)!.level).toBe('poor');
    expect(edgePresentationFinding({ everted: 0, flat: 0 })).toBeNull();
    expect(edgePresentationFinding({ everted: 7, flat: 3 })!.level).toBe('fair');
    expect(countFinding('tipCollisions', 2, 'Tip collisions')).toEqual({ metric: 'tipCollisions', level: 'poor', text: 'Tip collisions: 2' });
  });

  it('grades motion by the weakest skill tier', () => {
    expect(motionFinding(undefined)).toBeNull();
    const base = { seconds: 10, pathLengthCm: 1, path: [], ideal: null, speed: [] };
    expect(motionFinding({ ...base, smoothness: 0.95, accuracyMm: 0.4, jawsControl: 0.95 })!.level).toBe('good');
    const finding = motionFinding({ ...base, smoothness: 0.95, accuracyMm: 1.2, jawsControl: null })!;
    expect(finding.level).toBe('fair');
    expect(finding.text).toContain('Accuracy');
  });

  it('grades the last knot time against the personal best', () => {
    expect(knotTimeFinding(null, 10)).toBeNull();
    expect(knotTimeFinding(10, 10)!.level).toBe('good');
    expect(knotTimeFinding(12, 10)!.level).toBe('fair');
    expect(knotTimeFinding(20, 10)!.level).toBe('poor');
  });
});
