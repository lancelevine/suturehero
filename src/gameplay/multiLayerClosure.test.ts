import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { describeMultiLayer, multiLayerSummary, SUPPORT_RANGE_MM } from './multiLayerClosure';

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
let order = 0;
const wall = (z: number) => [
  { entry: v(0.1, 0.1, z), exit: v(0.1, 0.3, z), entryWall: true, exitWall: true, crossesWound: false, order: ++order },
  { entry: v(-0.1, 0.3, z), exit: v(-0.1, 0.1, z), entryWall: true, exitWall: true, crossesWound: false, order: ++order },
];
const skin = (z: number) => ({ entry: v(0.2, 0.41, z), exit: v(-0.2, 0.41, z), crossesWound: true, order: ++order });
const along = (p: { z: number }) => p.z;

describe('multi-layer closure', () => {
  it('is silent without a buried stitch', () => {
    expect(multiLayerSummary([skin(0)], along)).toBeNull();
    expect(describeMultiLayer(null)).toBe('');
  });
  it('rewards deep first and skin stitches over buried ones', () => {
    const summary = multiLayerSummary([...wall(0), ...wall(20), skin(2), skin(20 + SUPPORT_RANGE_MM + 5)], along)!;
    expect(summary).toEqual({ buried: 2, skin: 2, deepFirst: true, supported: 1 });
    expect(describeMultiLayer(summary)).toMatch(/deep layer first ✓ · 1 of 2 .*tension not simulated/);
  });
  it('flags a skin stitch placed before the deep layer', () => {
    const summary = multiLayerSummary([skin(0), ...wall(0)], along)!;
    expect(summary.deepFirst).toBe(false);
    expect(describeMultiLayer(summary)).toMatch(/before the skin/);
    expect(describeMultiLayer(multiLayerSummary(wall(0), along))).toMatch(/now close the skin/);
  });
});
