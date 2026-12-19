/**
 * Local contrast normalisation for marker decoding (2026-12-13). On dark OV9281 frames (mean grey ≈ 36/255,
 * white pads ≈ 89) the angled ring faces get little light and the detected square bleeds 10–18 px into the
 * shadowed crease. Rescaling each pixel by the mean and spread of its neighbourhood evens out the lighting
 * before thresholding. Approximate; benchmarked offline on one recording only. On by default since 0.473; `?markerContrast=off` turns it off.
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

/** Contrast mode from the address: on ('local') unless `?markerContrast=off`. */
export function markerContrastMode(search: string): 'local' | 'off' {
  return new URLSearchParams(search).get('markerContrast') === 'off' ? 'off' : 'local';
}
