import { expect, it } from 'vitest';
import { cameraAxesRequested } from './camera1Overlay';

it('leaves the shaft axis and tip dots off camera 1 unless ?cameraAxes=1 (0.506)', () => {
  expect(cameraAxesRequested('')).toBe(false);
  expect(cameraAxesRequested('?cameraAxes=1')).toBe(true);
});
