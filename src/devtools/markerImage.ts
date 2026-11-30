import { MARKER_CODES } from '../input/arucoDictionary';

/**
 * Marker images for the synthetic 3D camera (accuracy benchmark, 2026-11-30): the 6×6 cell grid of a
 * SUTUREHERO_4X4_50 marker, true = white. The outer ring of cells is the black border; the inner 4×4 cells hold
 * the code, most significant bit first, row by row (js-aruco2 reads cells the same way; a set bit is white).
 */
export const MARKER_CELLS = 6;
const CODE_BITS = 16;

export function markerGrid(id: number): boolean[][] {
  const code = MARKER_CODES[id];
  if (code === undefined) throw new Error(`No marker ${id} in the dictionary`);
  const bits = code.toString(2).padStart(CODE_BITS, '0');
  return Array.from({ length: MARKER_CELLS }, (_, row) =>
    Array.from({ length: MARKER_CELLS }, (_, column) => {
      const border = row === 0 || column === 0 || row === MARKER_CELLS - 1 || column === MARKER_CELLS - 1;
      return border ? false : bits[(row - 1) * 4 + (column - 1)] === '1';
    }));
}

/** Draws marker `id` filling a square canvas of `size` pixels (black border included). */
export function drawMarker(context: CanvasRenderingContext2D, id: number, size: number) {
  const grid = markerGrid(id);
  const cell = size / MARKER_CELLS;
  for (let row = 0; row < MARKER_CELLS; row++) {
    for (let column = 0; column < MARKER_CELLS; column++) {
      context.fillStyle = grid[row][column] ? '#ffffff' : '#000000';
      context.fillRect(column * cell, row * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
}
