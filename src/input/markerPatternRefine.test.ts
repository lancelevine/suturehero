import { expect, it } from 'vitest';
import type { GrayFrame } from './markerFlow';
import { flowPatternRefineRequested, MAX_CORNER_MOVE_PX, patternCellWhite, refineToPattern, squareToQuad } from './markerPatternRefine';

type Point = { x: number; y: number };

/** Level-0 image (half flow resolution) of marker `id` drawn on grey through the quad `corners` (flow px), supersampled. */
function render(id: number, corners: Point[], width = 240, height = 160): GrayFrame {
  const pixels = new Uint8Array(width * height).fill(90);
  const H = squareToQuad(corners.map((p) => ({ x: p.x / 2, y: p.y / 2 })))!;
  // Invert the homography numerically per pixel: solve for (u, v) with a 3×3 inverse.
  const m = [[H[0], H[1], H[2]], [H[3], H[4], H[5]], [H[6], H[7], 1]];
  const det = m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const inv = [
    [(m[1][1] * m[2][2] - m[1][2] * m[2][1]) / det, (m[0][2] * m[2][1] - m[0][1] * m[2][2]) / det, (m[0][1] * m[1][2] - m[0][2] * m[1][1]) / det],
    [(m[1][2] * m[2][0] - m[1][0] * m[2][2]) / det, (m[0][0] * m[2][2] - m[0][2] * m[2][0]) / det, (m[0][2] * m[1][0] - m[0][0] * m[1][2]) / det],
    [(m[1][0] * m[2][1] - m[1][1] * m[2][0]) / det, (m[0][1] * m[2][0] - m[0][0] * m[2][1]) / det, (m[0][0] * m[1][1] - m[0][1] * m[1][0]) / det],
  ];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let b = 0; b < 4; b++) {
        for (let a = 0; a < 4; a++) {
          const px = x + (a + 0.5) / 4 - 0.5, py = y + (b + 0.5) / 4 - 0.5;
          const w = inv[2][0] * px + inv[2][1] * py + inv[2][2];
          const u = (inv[0][0] * px + inv[0][1] * py + inv[0][2]) / w, v = (inv[1][0] * px + inv[1][1] * py + inv[1][2]) / w;
          const onLabel = u >= -1 / 6 && u <= 7 / 6 && v >= -1 / 6 && v <= 7 / 6;
          sum += !onLabel ? 90 : patternCellWhite(id, Math.floor(u * 6), Math.floor(v * 6)) ? 220 : 30;
        }
      }
      pixels[y * width + x] = Math.round(sum / 16);
    }
  }
  return { width, height, pixels };
}

const truth: Point[] = [{ x: 180, y: 110 }, { x: 236, y: 118 }, { x: 230, y: 172 }, { x: 176, y: 166 }];
const worst = (a: Point[], b: Point[]) => Math.max(...a.map((p, i) => Math.hypot(p.x - b[i].x, p.y - b[i].y)));

it('pulls a drifted quad back onto the printed pattern', () => {
  const frame = render(3, truth);
  const drifted = truth.map((p, i) => ({ x: p.x + [1.5, -1, 2, -1.5][i], y: p.y + [-1, 1.5, 1, 2][i] }));
  const fitted = refineToPattern(frame, { id: 3, corners: drifted });
  expect(fitted).not.toBeNull();
  expect(worst(fitted!.marker.corners, truth)).toBeLessThan(0.5);
  expect(fitted!.correlation).toBeGreaterThan(0.9);
});

it('refuses a quad that does not sit on its own pattern', () => {
  // Marker 3 drawn, quad claims marker 5: the code cells disagree, so the match is poor or the fit wanders.
  const frame = render(3, truth);
  const wrong = refineToPattern(frame, { id: 5, corners: truth });
  if (wrong) expect(wrong.correlation).toBeLessThan(0.9);
  // A blank image has nothing to match.
  const blank: GrayFrame = { width: 240, height: 160, pixels: new Uint8Array(240 * 160).fill(90) };
  expect(refineToPattern(blank, { id: 3, corners: truth })).toBeNull();
});

it('never moves a corner further than the limit', () => {
  const frame = render(3, truth);
  const far = truth.map((p) => ({ x: p.x + 8, y: p.y - 6 }));
  const fitted = refineToPattern(frame, { id: 3, corners: far });
  if (fitted) expect(worst(fitted.marker.corners, far)).toBeLessThanOrEqual(MAX_CORNER_MOVE_PX);
});

it('draws black borders, a white margin and the code cells', () => {
  expect(patternCellWhite(0, 0, 3)).toBe(false);
  expect(patternCellWhite(0, 5, 5)).toBe(false);
  expect(patternCellWhite(0, -1, 2)).toBe(true);
  // Marker 0 is 0xb532 = 1011 0101 0011 0010: first code row 1,0,1,1.
  expect([1, 2, 3, 4].map((x) => patternCellWhite(0, x, 1))).toEqual([true, false, true, true]);
});

it('is on unless ?flowPattern=off', () => {
  expect(flowPatternRefineRequested('')).toBe(true);
  expect(flowPatternRefineRequested('?flowPattern=off')).toBe(false);
});

it('drops a track only after it matched its pattern and then stopped matching for a while', async () => {
  const { patternLockLost, PATTERN_LOST_MS } = await import('./markerPatternRefine');
  expect(patternLockLost(undefined, 10_000)).toBe(false);
  expect(patternLockLost(1000, 1000 + PATTERN_LOST_MS)).toBe(false);
  expect(patternLockLost(1000, 1001 + PATTERN_LOST_MS)).toBe(true);
});

it('keeps the decoder corner placement through later fits (anchored corners)', async () => {
  const { anchoredCorners, patternAnchor } = await import('./markerPatternRefine');
  const frame = render(3, truth);
  // Decoded corners sit 0.8 px outside the true square, as a thresholded outline might.
  const decoded = truth.map((p, i) => ({ x: p.x + [-0.8, 0.8, 0.8, -0.8][i], y: p.y + [-0.8, -0.8, 0.8, 0.8][i] }));
  const seedFit = refineToPattern(frame, { id: 3, corners: decoded })!;
  const anchor = patternAnchor(seedFit, decoded)!;
  // A later frame of the same still marker, starting from a drifted flow quad.
  const laterFit = refineToPattern(frame, { id: 3, corners: truth.map((p) => ({ x: p.x + 1.2, y: p.y - 0.9 })) })!;
  expect(worst(anchoredCorners(laterFit, anchor), decoded)).toBeLessThan(0.3);
});
