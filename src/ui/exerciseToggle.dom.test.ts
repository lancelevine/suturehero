// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { mountExerciseToggle } from './exerciseToggle';

const opts = { value: 'endurance', labelOn: 'End endurance run', labelOff: 'Endurance (20 passes)' };

it('starts from the address and switches in place', () => {
  window.history.replaceState(null, '', '/?exercise=endurance&x=1');
  const button = document.createElement('button');
  const toggle = mountExerciseToggle(button, opts);
  expect(toggle.on()).toBe(true);
  expect(button.textContent).toBe('End endurance run');
  expect(button.getAttribute('aria-pressed')).toBe('true');
  button.click();
  expect(toggle.on()).toBe(false);
  expect(button.textContent).toBe('Endurance (20 passes)');
  expect(new URL(window.location.href).searchParams.get('exercise')).toBeNull();
  expect(new URL(window.location.href).searchParams.get('x')).toBe('1');
  button.click();
  expect(new URL(window.location.href).searchParams.get('exercise')).toBe('endurance');
});

it('is off when the address names another exercise', () => {
  window.history.replaceState(null, '', '/?exercise=landmark');
  const toggle = mountExerciseToggle(document.createElement('button'), opts);
  expect(toggle.on()).toBe(false);
});
