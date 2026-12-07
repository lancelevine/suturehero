// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { updateKnotStateDisplay } from './knotStateDisplay';

it('hides the knot state outside free tying and marks a seated throw away from the tissue as tightened', () => {
  const element = document.createElement('div');
  const free = { active: false, handlingHint: 'Slide the throw down', retainedThrow: { phase: 'seated' }, knotAtTissue: false, sequence: { throws: [1], label: 'square' }, passage: { hasOpening: false } };
  updateKnotStateDisplay(element, free);
  expect(element.hidden).toBe(true);
  updateKnotStateDisplay(element, { ...free, active: true });
  expect(element.hidden).toBe(false);
  expect(element.textContent).toBe('Slide the throw down');
  expect(element.dataset.phase).toBe('tightened');
  updateKnotStateDisplay(element, { ...free, active: true, knotAtTissue: true });
  expect(element.textContent).toMatch(/^Throw 1 seated at tissue/);
  expect(element.dataset.phase).toBe('seated');
});
