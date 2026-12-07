import { describe, expect, it } from 'vitest';
import { buildCutSkin, gapeAt, layoutLimbs } from './cutSkinMesh';
import { gapeShapeFor, generateWound } from './woundLayout';

const layers = [{ depth: 0.03, color: [1, 0.8, 0.7] as const }, { depth: 0.3, color: [0.8, 0.4, 0.4] as const }, { depth: 1, color: [1, 0.9, 0.5] as const }];
const build = (limbs: [number, number][][]) => buildCutSkin({ halfWidth: 0.6, halfLength: 1.2, limbs, surfaceY: () => 0.4, depth: 0.3, layers, step: 0.05 });

describe('cutSkinMesh', () => {
  it('is one whole surface without a cut', () => {
    const { skin, walls, splitCount } = build([]);
    expect(splitCount).toBe(0);
    expect(walls.indices.length).toBe(0);
    expect(skin.positions.length / 3).toBe(25 * 49);
  });
  it('splits along a straight cut, gapes most in the middle and stays whole past the ends', () => {
    const { skin, walls, splitCount } = build([[[0, -0.8], [0, 0.8]]]);
    expect(splitCount).toBeGreaterThan(20);
    expect(walls.indices.length).toBeGreaterThan(0);
    const xs = (zTarget: number) => {
      const near: number[] = [];
      for (let i = 0; i < skin.positions.length; i += 3) if (Math.abs(skin.positions[i + 2] - zTarget) < 1e-6 && Math.abs(skin.positions[i]) < 0.15) near.push(skin.positions[i]);
      return near;
    };
    const middle = xs(0);
    expect(Math.min(...middle)).toBeLessThan(-0.06);
    expect(Math.max(...middle)).toBeGreaterThan(0.06);
    // Past the end there is a single shared point on the centre line.
    expect(xs(1.0).filter((x) => Math.abs(x) < 1e-6).length).toBe(1);
    expect(gapeAt(0)).toBe(0);
    expect(gapeAt(0.5)).toBeGreaterThan(gapeAt(0.1));
  });
  it('colours the walls by layer from the skin down', () => {
    const { walls } = build([[[0, -0.8], [0, 0.8]]]);
    const top = Math.max(...Array.from({ length: walls.positions.length / 3 }, (_, i) => walls.positions[i * 3 + 1]));
    for (let i = 0; i < walls.positions.length / 3; i++) {
      const below = top - walls.positions[i * 3 + 1];
      const expected = layers.find((layer) => below <= layer.depth + 1e-6)!.color;
      expect(walls.colors[i * 3]).toBeCloseTo(expected[0], 6);
    }
  });
  it('opens every limb of a stellate wound', () => {
    const wound = generateWound('stellate', 4);
    const { walls, splitCount } = build(layoutLimbs(wound, 27) as [number, number][][]);
    expect(splitCount).toBeGreaterThan(wound.limbs.length * 5);
    expect(walls.indices.length).toBeGreaterThan(0);
  });
  it('closes the gape where stitches pull it together', () => {
    const closed = buildCutSkin({ halfWidth: 0.6, halfLength: 1.2, limbs: [[[0, -0.8], [0, 0.8]]], surfaceY: () => 0.4, depth: 0.3, layers, step: 0.05, closureAt: () => 1 });
    for (let i = 0; i < closed.skin.positions.length; i += 3) if (Math.abs(closed.skin.positions[i + 2]) < 1e-6 && Math.abs(closed.skin.positions[i]) < 0.04) expect(Math.abs(closed.skin.positions[i])).toBeLessThan(1e-9);
  });
  it('gives the same mesh open and closed, so the view can blend between them', () => {
    const limbs = layoutLimbs(generateWound('stellate', 4), 27) as [number, number][][];
    const make = (closure: number) => buildCutSkin({ halfWidth: 0.6, halfLength: 1.2, limbs, surfaceY: () => 0.4, depth: 0.3, layers, step: 0.05, closureAt: () => closure });
    const open = make(0);
    const closed = make(1);
    expect(closed.skin.positions.length).toBe(open.skin.positions.length);
    expect(closed.walls.positions.length).toBe(open.walls.positions.length);
    expect(Array.from(closed.skin.indices)).toEqual(Array.from(open.skin.indices));
  });
  it('does not fold the skin over (no turned-over triangles bigger than a sliver), open or closed', () => {
    for (const [kind, seed] of [['stellate', 4], ['stellate', 9], ['jagged', 3], ['curved', 5]] as const) {
      for (const closure of [0, 1]) {
        const { skin } = buildCutSkin({ halfWidth: 1.2, halfLength: 1.6, limbs: layoutLimbs(generateWound(kind, seed), 27) as [number, number][][], surfaceY: () => 0.4, depth: 0.2, layers, gapeShape: gapeShapeFor(kind), closureAt: () => closure });
        const p = skin.positions;
        const ix = skin.indices;
        let foldedArea = 0;
        for (let t = 0; t < ix.length; t += 3) {
          const [a, b, c] = [ix[t], ix[t + 1], ix[t + 2]];
          const area = ((p[b * 3 + 2] - p[a * 3 + 2]) * (p[c * 3] - p[a * 3]) - (p[b * 3] - p[a * 3]) * (p[c * 3 + 2] - p[a * 3 + 2])) / 2;
          if (area < 0) foldedArea -= area;
        }
        // Grid triangles are about 4.5e-4 square units; folds were up to 1e-2 each before unfolding.
        expect(foldedArea, `${kind} ${seed} closure ${closure}`).toBeLessThan(5e-5);
      }
    }
  });
  it('keeps skin triangles near a stellate centre short (no spiky fans where the flaps retract)', () => {
    // Before capping the summed limb pushes, edges reached 0.25 units (~7 mm, 8 grid steps) on stellate 4.
    for (const seed of [4, 9]) {
      const { skin } = buildCutSkin({ halfWidth: 1.2, halfLength: 1.6, limbs: layoutLimbs(generateWound('stellate', seed), 27) as [number, number][][], surfaceY: () => 0.4, depth: 0.2, layers, gapeShape: gapeShapeFor('stellate'), closureAt: () => 0 });
      const p = skin.positions;
      const ix = skin.indices;
      let longest = 0;
      for (let t = 0; t < ix.length; t += 3) {
        for (let k = 0; k < 3; k++) {
          const a = ix[t + k];
          const b = ix[t + ((k + 1) % 3)];
          longest = Math.max(longest, Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 2] - p[b * 3 + 2]));
        }
      }
      expect(longest, `stellate ${seed}`).toBeLessThan(0.15);
    }
  });
  it('covers the whole strip once closed, counting the filler triangles (no holes)', () => {
    // Without the filler, a closed stellate 4 lacked ~0.016 square units (~12 mm²) round its centre.
    for (const [kind, seed] of [['stellate', 4], ['stellate', 9], ['jagged', 3], ['curved', 5]] as const) {
      const { skin, fillerIndices } = buildCutSkin({ halfWidth: 1.2, halfLength: 1.6, limbs: layoutLimbs(generateWound(kind, seed), 27) as [number, number][][], surfaceY: () => 0.4, depth: 0.2, layers, gapeShape: gapeShapeFor(kind), closureAt: () => 1 });
      const p = skin.positions;
      let area = 0;
      for (const ix of [skin.indices, fillerIndices]) {
        for (let t = 0; t < ix.length; t += 3) {
          const [a, b, c] = [ix[t], ix[t + 1], ix[t + 2]];
          area += ((p[b * 3 + 2] - p[a * 3 + 2]) * (p[c * 3] - p[a * 3]) - (p[b * 3] - p[a * 3]) * (p[c * 3 + 2] - p[a * 3 + 2])) / 2;
        }
      }
      // Before the fold fix (build 0.413) the closed stellate lacked 0.0009 (triangles turned over at rest).
      expect(2.4 * 3.2 - area, `${kind} ${seed}`).toBeLessThan(0.001);
    }
  });
});
