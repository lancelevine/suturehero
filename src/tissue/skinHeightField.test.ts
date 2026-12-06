import { describe, expect, it } from 'vitest';
import { buildSkinField, skinShapeFieldRequested } from './skinHeightField';

describe('skinHeightField', () => {
  it('is off unless skinShape=field', () => {
    expect(skinShapeFieldRequested('?bodyModel=mesh')).toBe(false);
    expect(skinShapeFieldRequested('?skinShape=field')).toBe(true);
  });
  it('follows a bumpy surface between grid points', () => {
    const height = (x: number, z: number) => 1 - 0.1 * x * x + 0.05 * Math.sin(3 * z);
    const field = buildSkinField(height, 1, 2, 0.02);
    for (const [x, z] of [[0, 0], [0.5, 0.3], [-0.9, -1.7], [0.33, 1.21]]) {
      expect(field.drop(x, z)).toBeCloseTo(height(0, 0) - height(x, z), 3);
    }
  });
  it('fills points outside the mesh from their neighbours and clamps outside the grid', () => {
    const field = buildSkinField((x) => (x > 0.5 ? -Infinity : 1 - x), 1, 1, 0.25);
    expect(field.drop(0.75, 0)).toBeCloseTo(0.5, 9);
    expect(field.drop(-5, 0)).toBeCloseTo(-1, 9);
  });
});
