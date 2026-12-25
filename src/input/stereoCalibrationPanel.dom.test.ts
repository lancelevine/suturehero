// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { mountStereoCalibrationPanel } from './stereoCalibrationPanel';

const camera = { cameraMatrix: [[700, 0, 480], [0, 700, 270], [0, 0, 1]], distortionCoefficients: [0, 0, 0, 0, 0] };
const solved = {
  format: 'suturehero-stereo-calibration-v1',
  imageSize: { width: 960, height: 540 },
  camera1: camera,
  camera2: camera,
  stereo: { rotation: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], translationMm: [120, 0, 0], rmsPx: 0.42 },
};

function mount() {
  const anchor = document.createElement('div');
  document.body.append(anchor);
  return mountStereoCalibrationPanel(anchor, { cameras: () => ({ first: 'a', second: 'b' }), reset: () => {} });
}

it('keeps stereo on after a new in-app solve (recalibrating used to switch it off)', () => {
  const panel = mount();
  panel.enabled.checked = true;
  window.dispatchEvent(new CustomEvent('suturehero:stereo-calibration-solved', { detail: solved }));
  expect(panel.calibration).not.toBeNull();
  expect(panel.enabled.checked).toBe(true);
});

it('leaves stereo off after a solve when it was off', () => {
  const panel = mount();
  panel.enabled.checked = false;
  window.dispatchEvent(new CustomEvent('suturehero:stereo-calibration-solved', { detail: solved }));
  expect(panel.enabled.checked).toBe(false);
});
