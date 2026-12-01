// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { bindTraineeInput } from './traineeExport';

const memory = () => {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};

it('exports the participant code instead of the name while study mode is on', () => {
  const storage = memory();
  const host = document.createElement('div');
  const input = document.createElement('input');
  host.append(input);
  const identity = bindTraineeInput(input, storage);
  input.value = 'Jane Doe';
  input.dispatchEvent(new Event('change'));
  expect(identity()).toBe('Jane Doe');
  const box = host.querySelector<HTMLInputElement>('.study-mode-toggle input')!;
  box.checked = true;
  box.dispatchEvent(new Event('change'));
  expect(identity()).toMatch(/^P-/);
  expect(input.disabled).toBe(true);
  box.checked = false;
  box.dispatchEvent(new Event('change'));
  expect(identity()).toBe('Jane Doe');
});
