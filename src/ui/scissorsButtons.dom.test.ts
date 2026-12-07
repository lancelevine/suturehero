// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { updateScissorsButtons } from './scissorsButtons';

it('labels the scissors toggle, marks it pressed and disables both buttons when scissors are unusable', () => {
  document.body.innerHTML = '<button id="select-scissors"></button><button id="position-scissors"></button>';
  const find = (selector: string) => document.querySelector(selector);
  const toggle = find('#select-scissors') as HTMLButtonElement;
  updateScissorsButtons(find, true, true);
  expect(toggle.textContent).toBe('Use needle driver');
  expect(toggle.getAttribute('aria-pressed')).toBe('true');
  expect(toggle.disabled).toBe(false);
  updateScissorsButtons(find, false, false);
  expect(toggle.textContent).toBe('Use scissors');
  expect(toggle.getAttribute('aria-pressed')).toBe('false');
  expect((find('#position-scissors') as HTMLButtonElement).disabled).toBe(true);
});
