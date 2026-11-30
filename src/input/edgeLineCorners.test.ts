import { describe, expect, it } from 'vitest';
import { refineCornersByEdges, type Point } from './edgeLineCorners';

/** An anti-aliased dark quad on white: each pixel's grey value from 8×8 supersampling, so edges are accurate. */
function renderQuad(width: number, height: number, quad: Point[]) {
  const inside = (x: number, y: number) => quad.every((a, i) => {
    const b = quad[(i + 1) % 4];
    return (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x) >= 0;
  });
  const image = new Float32Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    let dark = 0;
    for (let sy = 0; sy < 8; sy++) for (let sx = 0; sx < 8; sx++) if (inside(x + (sx + 0.5) / 8, y + (sy + 0.5) / 8)) dark++;
    image[y * width + x] = 240 - (230 * dark) / 64;
  }
  // Pixel (x, y) covers [x, x+1); its value is sampled at the pixel centre.
  return (x: number, y: number) => (x < 0 || y < 0 || x >= width || y >= height ? NaN : image[y * width + x]);
}

const shifted = (quad: Point[], dx: number, dy: number) => quad.map((p) => ({ x: p.x + dx, y: p.y + dy }));
const centres = (quad: Point[]) => shifted(quad, -0.5, -0.5);

describe('edge-line corner refinement', () => {
  it('recovers the corners of a tilted square to within 0.15 px from guesses 2 px inside', () => {
    const truth = [{ x: 30.3, y: 22.7 }, { x: 70.1, y: 28.4 }, { x: 64.6, y: 68.2 }, { x: 24.9, y: 62.5 }];
    const grey = renderQuad(100, 90, truth);
    const centre = truth.reduce((c, p) => ({ x: c.x + p.x / 4, y: c.y + p.y / 4 }), { x: 0, y: 0 });
    // Guesses pulled 2 px toward the centre, like the Harris refinement's bias (pixel-centre coordinates).
    const guess = centres(truth).map((p) => { const dx = centre.x - p.x, dy = centre.y - p.y, d = Math.hypot(dx, dy); return { x: p.x + 2 * dx / d, y: p.y + 2 * dy / d }; });
    const refined = refineCornersByEdges(grey, guess);
    const errors = centres(truth).map((p, i) => Math.hypot(refined[i].x - p.x, refined[i].y - p.y));
    errors.forEach((e) => expect(e).toBeLessThan(0.15));
  });

  it('keeps the corners when there is no edge to fit', () => {
    const flat = () => 200;
    const guess = [{ x: 10, y: 10 }, { x: 40, y: 10 }, { x: 40, y: 40 }, { x: 10, y: 40 }];
    expect(refineCornersByEdges(flat, guess)).toEqual(guess);
  });
});
