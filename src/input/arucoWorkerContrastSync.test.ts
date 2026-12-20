import { readFileSync } from 'node:fs';
import { transformSync } from 'esbuild';
import { expect, it } from 'vitest';
import { normaliseLocalContrastTwoScale } from './localContrast';

// arucoWorker.ts is a classic worker and keeps its own copy of the two-scale contrast step (0.536).
// This checks the copy still gives the same output as the tested module.
it('worker copy of two-scale local contrast matches localContrast.ts', () => {
  const source = readFileSync(new URL('./arucoWorker.ts', import.meta.url), 'utf8');
  const start = source.indexOf('function normaliseLocalContrastTwoScale(');
  expect(start).toBeGreaterThan(0);
  const end = source.indexOf('\n}\n', start) + 2;
  const js = transformSync(source.slice(start, end), { loader: 'ts' }).code;
  const workerCopy = new Function(`${js}; return normaliseLocalContrastTwoScale;`)() as typeof normaliseLocalContrastTwoScale;
  const width = 101, height = 67;
  const image = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const checker = (Math.floor(x / 20) + Math.floor(y / 20)) % 2 ? 170 : 50;
      image[y * width + x] = checker + ((x * 7 + y * 13) % 9);
    }
  }
  expect(Array.from(workerCopy(image, width, height))).toEqual(Array.from(normaliseLocalContrastTwoScale(image, width, height)));
});
