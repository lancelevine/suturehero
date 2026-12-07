import { describe, expect, it } from 'vitest';
import { caseLayout, WOUND_CASES, woundCase } from './woundCases';
import { LIMB_STEP_MM, woundLayoutRequested, woundRecord, woundRecordLabel } from './woundLayout';
import { buildCutSkin, layoutLimbs } from './cutSkinMesh';
import { gapeShapeFor } from './woundLayout';
import { woundHalfLength } from '../gameplay/woundLength';
import { SCENE_MM_PER_UNIT } from '../setup/sceneScale';

const layers = [{ depth: 0.03, color: [1, 0.8, 0.7] as const }, { depth: 0.3, color: [0.8, 0.4, 0.4] as const }, { depth: 1, color: [1, 0.9, 0.5] as const }];

describe('hand-designed wound cases', () => {
  it('has unique ids and fills each cut in at the generated wounds\' point spacing, keeping the corners', () => {
    expect(new Set(WOUND_CASES.map((entry) => entry.id)).size).toBe(WOUND_CASES.length);
    for (const entry of WOUND_CASES) {
      const layout = caseLayout(entry);
      layout.limbs.forEach(({ points }, limb) => {
        for (let i = 1; i < points.length; i++) expect(Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1])).toBeLessThanOrEqual(LIMB_STEP_MM + 1e-9);
        for (const corner of entry.limbs[limb]) expect(points.some(([x, z]) => x === corner[0] && z === corner[1])).toBe(true);
      });
    }
  });
  it('is chosen with woundCase=…, over a generated shape, and named in results', () => {
    const layout = woundLayoutRequested('?woundShape=random&woundCase=zigzag');
    expect(layout?.caseId).toBe('zigzag');
    expect(woundLayoutRequested('?woundCase=nonsense&woundShape=curved&woundSeed=2')?.caseId).toBeUndefined();
    const record = woundRecord('?woundCase=y-stellate');
    expect(record).toEqual({ kind: 'stellate', seed: null, model: 'chart', caseId: 'y-stellate' });
    expect(woundRecordLabel(record)).toBe('case y-stellate (chart)');
  });
  it('builds a cut skin without folds for every case', () => {
    for (const entry of WOUND_CASES) {
      const { skin } = buildCutSkin({ halfWidth: 1.2, halfLength: 1.6, limbs: layoutLimbs(caseLayout(entry), 27) as [number, number][][], surfaceY: () => 0.4, depth: 0.2, layers, gapeShape: gapeShapeFor(entry.kind), closureAt: () => 0 });
      const p = skin.positions;
      const ix = skin.indices;
      let folded = 0;
      for (let t = 0; t < ix.length; t += 3) {
        const [a, b, c] = [ix[t], ix[t + 1], ix[t + 2]];
        const area = ((p[b * 3 + 2] - p[a * 3 + 2]) * (p[c * 3] - p[a * 3]) - (p[b * 3] - p[a * 3]) * (p[c * 3 + 2] - p[a * 3 + 2])) / 2;
        if (area < 0) folded -= area;
      }
      expect(folded, entry.id).toBeLessThan(5e-5);
    }
  });
  it('returns null for an unknown id', () => {
    expect(woundCase('nope')).toBeNull();
  });
  it('builds the straight wound as one cut when woundSurface=cut', () => {
    const layout = woundLayoutRequested('?woundSurface=cut')!;
    expect(layout.straight).toBe(true);
    const points = layout.limbs[0].points;
    expect(points[0][1]).toBeCloseTo(-woundHalfLength('') * SCENE_MM_PER_UNIT);
    expect(points.every(([x]) => x === 0)).toBe(true);
    expect(woundRecord('?woundSurface=cut')).toEqual({ kind: 'straight', seed: null, model: 'chart' });
    expect(woundLayoutRequested('')).toBeNull();
    expect(woundLayoutRequested('?woundSurface=cut&woundShape=stellate&woundSeed=1')!.kind).toBe('stellate');
  });
});
