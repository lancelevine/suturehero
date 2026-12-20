/**
 * Local contrast normalisation for marker decoding (2026-12-13). On dark OV9281 frames (mean grey ≈ 36/255,
 * white pads ≈ 89) the angled ring faces get little light and the detected square bleeds 10–18 px into the
 * shadowed crease. Rescaling each pixel by the mean and spread of its neighbourhood evens out the lighting
 * before thresholding. Approximate; benchmarked offline on one recording only. On by default since 0.473 (two-scale since 0.536); `?markerContrast=off` turns it off.
 */
/** Neighbourhood half-width (px) for the local mean and spread. */
export const LOCAL_CONTRAST_RADIUS_PX = 8;
/** Output spread: one local standard deviation maps to this many grey levels. */
export const LOCAL_CONTRAST_GAIN = 48;
/** Smallest local standard deviation used (grey levels), so flat regions are not amplified into noise. */
export const LOCAL_CONTRAST_MIN_STD = 4;

/**
 * Returns a new grey image (one byte per pixel) with local contrast normalised.
 * Sliding-window sums (column sums over the window's rows, then a running sum along each row) replace the two
 * summed-area tables (0.511): the same integer box sums, so the output is bit-identical, at less memory and work.
 */
export function normaliseLocalContrast(grey: ArrayLike<number>, width: number, height: number, radius = LOCAL_CONTRAST_RADIUS_PX): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height);
  // Sums over the window's rows for each column; at most (2·radius+1)·255² per entry, well inside Int32.
  const columnSum = new Int32Array(width);
  const columnSquares = new Int32Array(width);
  let rowsTop = 0;
  let rowsBottom = 0;
  for (let y = 0; y < height; y++) {
    const top = Math.max(0, y - radius);
    const bottom = Math.min(height, y + radius + 1);
    while (rowsBottom < bottom) {
      const row = rowsBottom * width;
      for (let x = 0; x < width; x++) {
        const value = grey[row + x];
        columnSum[x] += value;
        columnSquares[x] += value * value;
      }
      rowsBottom++;
    }
    while (rowsTop < top) {
      const row = rowsTop * width;
      for (let x = 0; x < width; x++) {
        const value = grey[row + x];
        columnSum[x] -= value;
        columnSquares[x] -= value * value;
      }
      rowsTop++;
    }
    const rows = bottom - top;
    let boxSum = 0;
    let boxSquares = 0;
    const row = y * width;
    // Start with the window for x = 0, then slide it: add the column entering on the right, drop the one leaving.
    const firstRight = Math.min(width, radius + 1);
    for (let x = 0; x < firstRight; x++) {
      boxSum += columnSum[x];
      boxSquares += columnSquares[x];
    }
    for (let x = 0; x < width; x++) {
      const left = x - radius > 0 ? x - radius : 0;
      const right = x + radius + 1 < width ? x + radius + 1 : width;
      const count = rows * (right - left);
      const mean = boxSum / count;
      const variance = boxSquares / count - mean * mean;
      const std = Math.sqrt(variance > 0 ? variance : 0);
      out[row + x] = 128 + (grey[row + x] - mean) * LOCAL_CONTRAST_GAIN / (std > LOCAL_CONTRAST_MIN_STD ? std : LOCAL_CONTRAST_MIN_STD);
      const entering = x + radius + 1;
      if (entering < width) {
        boxSum += columnSum[entering];
        boxSquares += columnSquares[entering];
      }
      const leaving = x - radius;
      if (leaving >= 0) {
        boxSum -= columnSum[leaving];
        boxSquares -= columnSquares[leaving];
      }
    }
  }
  return out;
}

/**
 * Two-scale local contrast (build 0.536, default). Close markers have code cells wider than the 8 px window, so
 * inside a flat black or white cell the small window has no contrast and the output is flat grey: the cell's bit
 * becomes random and the marker fails to decode (synthetic ring at 200 mm: faces dropped, optical flow carried stale
 * corners 4–12 px off). Where the small window is flat compared with a wider one, blend toward the wider window's
 * normalisation; where it has contrast (edges, shadowed creases) the output equals normaliseLocalContrast.
 */
/** The wide window is measured on blocks of this size (px), then interpolated (cheap: about 1/64 of the pixels). */
export const LOCAL_CONTRAST_WIDE_BLOCK_PX = 8;
/** Wide window half-width in blocks: 9 × 9 blocks, about 72 px across. */
export const LOCAL_CONTRAST_WIDE_RADIUS_BLOCKS = 4;
/** Small-window spread below this share of the wide window's counts as flat (blend fully to the wide window). */
export const LOCAL_CONTRAST_FLAT_RATIO = 0.5;

/** Wide-window mean and standard deviation at each block centre. */
function wideBlockStats(grey: ArrayLike<number>, width: number, height: number) {
  const block = LOCAL_CONTRAST_WIDE_BLOCK_PX;
  const columns = Math.ceil(width / block);
  const rows = Math.ceil(height / block);
  // Summed-area tables of per-block sums (with a zero first row and column).
  const sum = new Float64Array((columns + 1) * (rows + 1));
  const squares = new Float64Array((columns + 1) * (rows + 1));
  const count = new Float64Array((columns + 1) * (rows + 1));
  for (let by = 0; by < rows; by++) {
    for (let bx = 0; bx < columns; bx++) {
      let s = 0, q = 0, n = 0;
      const yEnd = Math.min(height, (by + 1) * block), xEnd = Math.min(width, (bx + 1) * block);
      for (let y = by * block; y < yEnd; y++) {
        for (let x = bx * block; x < xEnd; x++) {
          const v = grey[y * width + x];
          s += v;
          q += v * v;
          n++;
        }
      }
      const at = (by + 1) * (columns + 1) + bx + 1, up = by * (columns + 1) + bx + 1, left = at - 1, diagonal = up - 1;
      sum[at] = s + sum[up] + sum[left] - sum[diagonal];
      squares[at] = q + squares[up] + squares[left] - squares[diagonal];
      count[at] = n + count[up] + count[left] - count[diagonal];
    }
  }
  const mean = new Float32Array(columns * rows);
  const std = new Float32Array(columns * rows);
  const r = LOCAL_CONTRAST_WIDE_RADIUS_BLOCKS;
  const box = (table: Float64Array, x0: number, y0: number, x1: number, y1: number) =>
    table[y1 * (columns + 1) + x1] - table[y0 * (columns + 1) + x1] - table[y1 * (columns + 1) + x0] + table[y0 * (columns + 1) + x0];
  for (let by = 0; by < rows; by++) {
    for (let bx = 0; bx < columns; bx++) {
      const x0 = Math.max(0, bx - r), y0 = Math.max(0, by - r), x1 = Math.min(columns, bx + r + 1), y1 = Math.min(rows, by + r + 1);
      const n = box(count, x0, y0, x1, y1);
      const m = box(sum, x0, y0, x1, y1) / n;
      const variance = box(squares, x0, y0, x1, y1) / n - m * m;
      mean[by * columns + bx] = m;
      std[by * columns + bx] = Math.sqrt(variance > 0 ? variance : 0);
    }
  }
  return { mean, std, columns, rows };
}

export function normaliseLocalContrastTwoScale(grey: ArrayLike<number>, width: number, height: number): Uint8ClampedArray {
  const radius = LOCAL_CONTRAST_RADIUS_PX;
  const block = LOCAL_CONTRAST_WIDE_BLOCK_PX;
  const wide = wideBlockStats(grey, width, height);
  const out = new Uint8ClampedArray(width * height);
  const columnSum = new Int32Array(width);
  const columnSquares = new Int32Array(width);
  // Horizontal interpolation between block centres: left block and weight of the right one, per pixel column.
  const leftBlock = new Int32Array(width);
  const rightWeight = new Float32Array(width);
  for (let x = 0; x < width; x++) {
    const blockX = Math.min(wide.columns - 1, Math.max(0, (x + 0.5) / block - 0.5));
    leftBlock[x] = Math.max(0, Math.min(wide.columns - 2, Math.floor(blockX)));
    rightWeight[x] = blockX - leftBlock[x];
  }
  // Wide statistics interpolated down to the current pixel row, per block column (one extra column for the edge).
  const rowMean = new Float32Array(wide.columns + 1);
  const rowStd = new Float32Array(wide.columns + 1);
  let rowsTop = 0;
  let rowsBottom = 0;
  for (let y = 0; y < height; y++) {
    const top = Math.max(0, y - radius);
    const bottom = Math.min(height, y + radius + 1);
    while (rowsBottom < bottom) {
      const row = rowsBottom * width;
      for (let x = 0; x < width; x++) {
        const value = grey[row + x];
        columnSum[x] += value;
        columnSquares[x] += value * value;
      }
      rowsBottom++;
    }
    while (rowsTop < top) {
      const row = rowsTop * width;
      for (let x = 0; x < width; x++) {
        const value = grey[row + x];
        columnSum[x] -= value;
        columnSquares[x] -= value * value;
      }
      rowsTop++;
    }
    const blockY = Math.min(wide.rows - 1, Math.max(0, (y + 0.5) / block - 0.5));
    const by0 = Math.floor(blockY), by1 = Math.min(wide.rows - 1, by0 + 1), fy = blockY - by0;
    for (let bx = 0; bx < wide.columns; bx++) {
      rowMean[bx] = wide.mean[by0 * wide.columns + bx] * (1 - fy) + wide.mean[by1 * wide.columns + bx] * fy;
      rowStd[bx] = wide.std[by0 * wide.columns + bx] * (1 - fy) + wide.std[by1 * wide.columns + bx] * fy;
    }
    rowMean[wide.columns] = rowMean[wide.columns - 1];
    rowStd[wide.columns] = rowStd[wide.columns - 1];
    const rows = bottom - top;
    const row = y * width;
    let boxSum = 0;
    let boxSquares = 0;
    for (let x = 0; x < Math.min(width, radius + 1); x++) {
      boxSum += columnSum[x];
      boxSquares += columnSquares[x];
    }
    for (let x = 0; x < width; x++) {
      const left = x - radius > 0 ? x - radius : 0;
      const right = x + radius + 1 < width ? x + radius + 1 : width;
      const count = rows * (right - left);
      const mean = boxSum / count;
      const variance = boxSquares / count - mean * mean;
      const std = Math.sqrt(variance > 0 ? variance : 0);
      const value = grey[row + x];
      const small = 128 + (value - mean) * LOCAL_CONTRAST_GAIN / (std > LOCAL_CONTRAST_MIN_STD ? std : LOCAL_CONTRAST_MIN_STD);
      const bx = leftBlock[x], fx = rightWeight[x];
      const wideStd = rowStd[bx] + (rowStd[bx + 1] - rowStd[bx]) * fx;
      const flatLimit = LOCAL_CONTRAST_FLAT_RATIO * wideStd;
      if (std >= flatLimit) {
        out[row + x] = small;
      } else {
        const wideMean = rowMean[bx] + (rowMean[bx + 1] - rowMean[bx]) * fx;
        const wideValue = 128 + (value - wideMean) * LOCAL_CONTRAST_GAIN / (wideStd > LOCAL_CONTRAST_MIN_STD ? wideStd : LOCAL_CONTRAST_MIN_STD);
        const weight = std / flatLimit;
        out[row + x] = weight * small + (1 - weight) * wideValue;
      }
      const entering = x + radius + 1;
      if (entering < width) {
        boxSum += columnSum[entering];
        boxSquares += columnSquares[entering];
      }
      const leaving = x - radius;
      if (leaving >= 0) {
        boxSum -= columnSum[leaving];
        boxSquares -= columnSquares[leaving];
      }
    }
  }
  return out;
}

export type MarkerContrastMode = 'twoScale' | 'local' | 'off';

/** Contrast mode from the address: two-scale by default; `?markerContrast=local` (0.473–0.535 single window) or `off`. */
export function markerContrastMode(search: string): MarkerContrastMode {
  const value = new URLSearchParams(search).get('markerContrast');
  return value === 'off' ? 'off' : value === 'local' ? 'local' : 'twoScale';
}
