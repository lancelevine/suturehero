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

/** Returns a new grey image (one byte per pixel) with local contrast normalised. */
export function normaliseLocalContrast(grey: Uint8Array | Uint8ClampedArray, width: number, height: number, radius = LOCAL_CONTRAST_RADIUS_PX): Uint8ClampedArray {
  const stride = width + 1;
  const sum = new Float64Array(stride * (height + 1));
  const squares = new Float64Array(stride * (height + 1));
  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    let rowSquares = 0;
    for (let x = 0; x < width; x++) {
      const value = grey[y * width + x];
      rowSum += value;
      rowSquares += value * value;
      sum[(y + 1) * stride + x + 1] = sum[y * stride + x + 1] + rowSum;
      squares[(y + 1) * stride + x + 1] = squares[y * stride + x + 1] + rowSquares;
    }
  }
  const out = new Uint8ClampedArray(width * height);
  for (let y = 0; y < height; y++) {
    const top = Math.max(0, y - radius);
    const bottom = Math.min(height, y + radius + 1);
    for (let x = 0; x < width; x++) {
      const left = Math.max(0, x - radius);
      const right = Math.min(width, x + radius + 1);
      const count = (bottom - top) * (right - left);
      const boxSum = sum[bottom * stride + right] - sum[top * stride + right] - sum[bottom * stride + left] + sum[top * stride + left];
      const boxSquares = squares[bottom * stride + right] - squares[top * stride + right] - squares[bottom * stride + left] + squares[top * stride + left];
      const mean = boxSum / count;
      const std = Math.sqrt(Math.max(0, boxSquares / count - mean * mean));
      out[y * width + x] = 128 + (grey[y * width + x] - mean) * LOCAL_CONTRAST_GAIN / Math.max(LOCAL_CONTRAST_MIN_STD, std);
    }
  }
  return out;
}

/** Contrast mode from the address: on ('local') unless `?markerContrast=off`. */
export function markerContrastMode(search: string): 'local' | 'off' {
  return new URLSearchParams(search).get('markerContrast') === 'off' ? 'off' : 'local';
}
