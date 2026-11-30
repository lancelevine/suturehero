import { describe, expect, it } from 'vitest';
import { MARKER_CODES } from '../input/arucoDictionary';
import { markerGrid } from './markerImage';

describe('marker image grid', () => {
  it('has a black border and the code bits inside, most significant bit first, row by row', () => {
    const grid = markerGrid(10);
    expect(grid.every((row, r) => row.every((white, c) => (r === 0 || c === 0 || r === 5 || c === 5 ? !white : true)))).toBe(true);
    const bits = grid.slice(1, 5).flatMap((row) => row.slice(1, 5)).map((white) => (white ? '1' : '0')).join('');
    expect(parseInt(bits, 2)).toBe(MARKER_CODES[10]);
  });

  it('rejects an id outside the dictionary', () => {
    expect(() => markerGrid(999)).toThrow();
  });
});
