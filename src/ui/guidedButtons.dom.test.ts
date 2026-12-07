// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { guidedButtonLabels, updateGuidedButtons } from './guidedButtons';

const base = { sandbox: false, preparingEdge: false, positioningSkin: false, oppositeEdgeNext: false, canBeginPass: true, canPositionForceps: false };

it('labels the guided buttons by step', () => {
  expect(guidedButtonLabels({ ...base, sandbox: true }).beginPass).toBe('Start guided exercise');
  expect(guidedButtonLabels({ ...base, preparingEdge: true }).beginPass).toBe('Begin needle pass');
  expect(guidedButtonLabels(base).beginPass).toBe('Start guided pass');
  expect(guidedButtonLabels({ ...base, oppositeEdgeNext: true, positioningSkin: true }).positionForceps).toBe('Position forceps at opposite edge');
  expect(guidedButtonLabels({ ...base, positioningSkin: true }).positionForceps).toBe('Position forceps at skin edge');
});

it('sets the buttons text and enabled state', () => {
  document.body.innerHTML = '<button id="begin-pass"></button><button id="position-forceps"></button>';
  const find = (selector: string) => document.querySelector(selector);
  updateGuidedButtons(find, base);
  expect(find('#begin-pass')!.textContent).toBe('Start guided pass');
  expect((find('#begin-pass') as HTMLButtonElement).disabled).toBe(false);
  expect((find('#position-forceps') as HTMLButtonElement).disabled).toBe(true);
  expect(find('#position-forceps')!.textContent).toBe('Position forceps');
});
