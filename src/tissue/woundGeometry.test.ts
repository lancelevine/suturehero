import { describe, expect, it } from 'vitest';
import { acrossWound, complexWound, distanceFromEdge, straightWound } from './woundGeometry';
import { generateWound } from './woundLayout';

describe('woundGeometry', () => {
  it('matches the straight wound: sides by x, distance from the gaping edge', () => {
    const wound = straightWound(() => 0.05);
    expect(acrossWound(wound(-0.2, 0), wound(0.2, 0))).toBe(true);
    expect(acrossWound(wound(0.1, 0), wound(0.3, 0.5))).toBe(false);
    expect(distanceFromEdge(wound(0.2, 0))).toBeCloseTo(0.15, 9);
  });
  it('puts points either side of a curved cut on different sides, and gapes most mid-limb', () => {
    const layout = generateWound('curved', 5);
    const wound = complexWound(layout, 27);
    const [mx, mz] = layout.limbs[0].points[30].map((v) => v / 27);
    const a = wound(mx - 0.1, mz);
    const b = wound(mx + 0.1, mz);
    expect(acrossWound(a, b)).toBe(true);
    expect(a.halfGap).toBeGreaterThan(0.05);
    const nearEnd = wound(layout.limbs[0].points[1][0] / 27 + 0.05, layout.limbs[0].points[1][1] / 27);
    expect(nearEnd.halfGap).toBeLessThan(a.halfGap);
  });
  it('treats the skin between two stellate limbs as one flap', () => {
    const layout = generateWound('stellate', 4);
    const wound = complexWound(layout, 27);
    const sides = new Set<string>();
    for (let angle = 0; angle < Math.PI * 2; angle += 0.05) sides.add(wound(Math.sin(angle) * 0.3, Math.cos(angle) * 0.3).side);
    expect(sides.size).toBe(layout.limbs.length);
    // Right at the centre the flaps are still told apart, and none counts as past a limb's end.
    const nearCentre = new Set<string>();
    for (let angle = 0; angle < Math.PI * 2; angle += 0.05) nearCentre.add(wound(Math.sin(angle) * 0.005, Math.cos(angle) * 0.005).side);
    expect(nearCentre.has('past-end')).toBe(false);
    expect(nearCentre.size).toBe(layout.limbs.length);
  });
  it('narrows the gape where stitches have closed it', () => {
    const layout = generateWound('jagged', 3);
    const [mx, mz] = layout.limbs[0].points[30].map((v) => v / 27);
    expect(complexWound(layout, 27, () => 1)(mx + 0.1, mz).halfGap).toBe(0);
  });
});

describe('stitchClosure', () => {
  it('closes fully at a stitch and not at all beyond its reach', async () => {
    const { stitchClosure, STITCH_CLOSURE_REACH } = await import('./woundGeometry');
    const closure = stitchClosure([[0, 0]]);
    expect(closure(0, 0)).toBe(1);
    expect(closure(0, STITCH_CLOSURE_REACH / 2)).toBeGreaterThan(0.3);
    expect(closure(0, STITCH_CLOSURE_REACH * 1.1)).toBe(0);
  });
});

describe('stellate gape', () => {
  it('spreads stellate flaps further apart than a single cut', async () => {
    const { STELLATE_GAPE_FACTOR } = await import('./woundLayout');
    const { gapeAt } = await import('./cutSkinMesh');
    const layout = generateWound('stellate', 4);
    const [mx, mz] = layout.limbs[0].points[10].map((v) => v / 27);
    const frame = complexWound(layout, 27)(mx + 0.001, mz);
    expect(STELLATE_GAPE_FACTOR).toBeGreaterThan(1);
    expect(frame.halfGap).toBeGreaterThan(gapeAt(0.3));
  });
});
