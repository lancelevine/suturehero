// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { MAGNIFICATION_STEPS } from '../scene/magnification';
import { mountMagnificationButton } from './magnificationButton';

it('steps the zoom and eyepiece frame on each click', () => {
  const host = document.createElement('div');
  const frame = document.createElement('div');
  const canvas = document.createElement('canvas');
  frame.append(canvas);
  let updates = 0;
  const camera = { zoom: 0, updateProjectionMatrix: () => { updates++; } };
  const button = mountMagnificationButton(host, { camera, canvas });
  expect(host.firstElementChild).toBe(button);
  expect(camera.zoom).toBe(MAGNIFICATION_STEPS[0].zoom);
  expect(button.textContent).toBe(`View: ${MAGNIFICATION_STEPS[0].label}`);
  for (let i = 1; i <= MAGNIFICATION_STEPS.length; i++) {
    button.click();
    const step = MAGNIFICATION_STEPS[i % MAGNIFICATION_STEPS.length];
    expect(camera.zoom).toBe(step.zoom);
    expect(frame.classList.contains('eyepiece-view')).toBe(step.eyepiece);
  }
  expect(updates).toBe(MAGNIFICATION_STEPS.length + 1);
});
