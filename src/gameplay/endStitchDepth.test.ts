import { expect, it } from 'vitest';
import { TISSUE_LAYERS } from '../tissue/anatomy';
import { describeEndStitches, endStitches } from './endStitchDepth';

const deep = TISSUE_LAYERS.epidermis.top - TISSUE_LAYERS.dermis.bottom;
const pass = (z: number, depth: number) => ({ entry: { z }, exit: { z }, depth });

it('grades the pass nearest each apex by depth', () => {
  expect(endStitches([pass(-1.05, deep), pass(1.0, 0.001), pass(0, deep)])).toEqual({ near: 'full depth', far: 'too shallow' });
  expect(endStitches([pass(0, deep)])).toEqual({ near: 'none yet', far: 'none yet' });
  expect(describeEndStitches([])).toBe('');
  expect(describeEndStitches([pass(-1.1, deep)])).toBe('End stitches: near end full depth ✓, far end no stitch at the apex yet');
});
