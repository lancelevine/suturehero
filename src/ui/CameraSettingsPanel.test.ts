import { expect, it } from 'vitest';
import { cameraConstraintSet } from './CameraSettingsPanel';

const capabilities = { exposureMode: ['continuous', 'manual'], focusMode: ['continuous', 'manual'] };

it('sends manual exposure mode with the current exposure time, and a manual exposure with manual mode (0.510)', () => {
  expect(cameraConstraintSet('exposureMode', 'manual', { exposureTime: 156.25 }, capabilities)).toEqual({ exposureMode: 'manual', exposureTime: 156.25 });
  expect(cameraConstraintSet('exposureMode', 'continuous', { exposureTime: 156.25 }, capabilities)).toEqual({ exposureMode: 'continuous' });
  expect(cameraConstraintSet('exposureTime', 70, {}, capabilities)).toEqual({ exposureTime: 70, exposureMode: 'manual' });
  expect(cameraConstraintSet('exposureTime', 70, {}, { exposureMode: ['continuous'] })).toEqual({ exposureTime: 70 });
  expect(cameraConstraintSet('gain', 3, {}, capabilities)).toEqual({ gain: 3 });
  expect(cameraConstraintSet('focusDistance', 2, {}, capabilities)).toEqual({ focusDistance: 2, focusMode: 'manual' });
});
