import { describe, expect, it } from 'vitest';
import { describeTipStitch, flapTips, gradeTipStitch, TIP_INSET_MM, type PathPoint } from './stellateTipStitch';
import type { WoundLayout } from '../tissue/woundLayout';

const ray = (deg: number): [number, number][] => [0, 1, 2, 3, 4, 20].map((r) => [Math.sin((deg * Math.PI) / 180) * r, Math.cos((deg * Math.PI) / 180) * r]);
const y: WoundLayout = { kind: 'stellate', seed: 0, limbs: [{ points: ray(0) }, { points: ray(120) }, { points: ray(240) }] };
const dermis = { top: 0.3, bottom: 1.5 };

/** A ring path through the tips at a given depth. */
const ringThrough = (depthMm: number, tips: { x: number; z: number }[]): PathPoint[] =>
  tips.flatMap((tip, k) => {
    const next = tips[(k + 1) % tips.length];
    return [0, 0.25, 0.5, 0.75].map((t) => ({ x: tip.x + (next.x - tip.x) * t, z: tip.z + (next.z - tip.z) * t, depthMm }));
  });

describe('stellate tip stitch', () => {
  it('finds one tip per wedge, set into the wedge between its limbs', () => {
    const tips = flapTips(y);
    expect(tips).toHaveLength(3);
    for (const tip of tips) expect(Math.hypot(tip.x, tip.z)).toBeCloseTo(TIP_INSET_MM);
    // The tip between the 0° and 120° limbs lies at 60°.
    expect(tips.some((t) => Math.abs(Math.atan2(t.x, t.z) - Math.PI / 3) < 1e-6)).toBe(true);
    expect(flapTips({ kind: 'jagged', seed: 0, limbs: [{ points: [[0, -10], [0, 10]] }] })).toEqual([]);
  });
  it('grades a dermal pass through every tip as good, and a shallow or partial one with fixes', () => {
    const tips = flapTips(y);
    const entry = { x: 6, z: -6 };
    const exit = { x: 6, z: 6 };
    const good = gradeTipStitch(y, ringThrough(0.8, tips), [entry, exit], dermis)!;
    expect(good).toEqual({ tips: 3, caught: 3, punctured: 0 });
    expect(describeTipStitch(good)).toMatch(/good/);
    const shallow = gradeTipStitch(y, ringThrough(0.1, tips), [entry, exit], dermis)!;
    expect(shallow.caught).toBe(0);
    const puncturing = gradeTipStitch(y, ringThrough(0.8, tips), [tips[0], exit], dermis)!;
    expect(puncturing.punctured).toBe(1);
    expect(describeTipStitch(puncturing)).toMatch(/away from the tips/);
  });
  it('ignores passes far from the centre', () => {
    expect(gradeTipStitch(y, [{ x: 15, z: 15, depthMm: 1 }], [{ x: 14, z: 15 }, { x: 16, z: 15 }], dermis)).toBeNull();
  });
});
