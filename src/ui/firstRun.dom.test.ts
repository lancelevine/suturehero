// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { finishFirstRun, mountFirstRunReplay } from './firstRun';

const memory = () => {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};

it('reopens the walkthrough from the Guide panel after it was finished, once', () => {
  const storage = memory();
  finishFirstRun(storage);
  const guide = document.createElement('details');
  guide.append(document.createElement('summary'));
  const host = document.createElement('div');
  const button = mountFirstRunReplay(guide, host, storage);
  expect(guide.children[1]).toBe(button);
  button.click();
  button.click();
  expect(host.querySelectorAll('.first-run')).toHaveLength(1);
  expect(host.textContent).toContain('STEP 1 OF 4');
});
