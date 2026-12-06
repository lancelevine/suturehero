/**
 * The skin's real shape under the practice pad (Lance, 2026-12-06: "the pad must take the skin's shape so a
 * wound can go anywhere"). Instead of one fitted curve (y = top − k·x² − kAlong·z²), the pad top follows a
 * grid of measured skin heights read from the body mesh, and every tissue layer follows at its depth below
 * it. Physics stays locally flat: depth is measured straight down from the skin above (Lance agreed).
 *
 * Off unless `?skinShape=field` (with `bodyModel=mesh`); the fitted curve stays the default until checked.
 * Heights are geometry from the MakeHuman model, not measured anatomy.
 */

/** Grid spacing of the sampled skin (scene units; 1 mm). */
export const FIELD_STEP = 1 / 27;

export function skinShapeFieldRequested(search: string = (globalThis as { location?: { search?: string } }).location?.search ?? '') {
  return new URLSearchParams(search).get('skinShape') === 'field';
}

/**
 * A grid of skin drops (how far the skin lies below the pad top at the wound's centre), over
 * |x| ≤ halfWidth, |z| ≤ halfLength. Grid points where `height` gives no value (outside the mesh) take
 * the nearest valid value along their row, then along their column. Lookups outside the grid clamp to its edge.
 */
export interface SkinField {
  /** How far the skin has fallen at (x, z) below the top at the wound's centre (scene units). */
  drop(x: number, z: number): number;
}

export function buildSkinField(height: (x: number, z: number) => number, halfWidth: number, halfLength: number, step = FIELD_STEP): SkinField {
  const columns = Math.max(2, Math.ceil((2 * halfWidth) / step) + 1);
  const rows = Math.max(2, Math.ceil((2 * halfLength) / step) + 1);
  const dx = (2 * halfWidth) / (columns - 1);
  const dz = (2 * halfLength) / (rows - 1);
  const top = height(0, 0);
  const values = new Float64Array(columns * rows);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const value = height(-halfWidth + column * dx, -halfLength + row * dz);
      values[row * columns + column] = Number.isFinite(value) && Number.isFinite(top) ? top - value : NaN;
    }
  }
  fillGaps(values, columns, rows);
  const at = (column: number, row: number) => values[row * columns + column];
  return {
    drop(x, z) {
      const u = Math.min(columns - 1, Math.max(0, (x + halfWidth) / dx));
      const v = Math.min(rows - 1, Math.max(0, (z + halfLength) / dz));
      const c0 = Math.min(columns - 2, Math.floor(u));
      const r0 = Math.min(rows - 2, Math.floor(v));
      const fu = u - c0;
      const fv = v - r0;
      const near = at(c0, r0) * (1 - fu) + at(c0 + 1, r0) * fu;
      const far = at(c0, r0 + 1) * (1 - fu) + at(c0 + 1, r0 + 1) * fu;
      return near * (1 - fv) + far * fv;
    },
  };
}

/** Replaces NaN grid values with the nearest valid one along the row, then the column; 0 when none. */
function fillGaps(values: Float64Array, columns: number, rows: number) {
  const fillLine = (count: number, index: (i: number) => number) => {
    for (let i = 0; i < count; i++) {
      if (!Number.isNaN(values[index(i)])) continue;
      for (let reach = 1; reach < count; reach++) {
        const before = i - reach >= 0 ? values[index(i - reach)] : NaN;
        const after = i + reach < count ? values[index(i + reach)] : NaN;
        const found = !Number.isNaN(before) ? before : after;
        if (!Number.isNaN(found)) { values[index(i)] = found; break; }
      }
    }
  };
  for (let row = 0; row < rows; row++) fillLine(columns, (i) => row * columns + i);
  for (let column = 0; column < columns; column++) fillLine(rows, (i) => i * columns + column);
  for (let i = 0; i < values.length; i++) if (Number.isNaN(values[i])) values[i] = 0;
}
