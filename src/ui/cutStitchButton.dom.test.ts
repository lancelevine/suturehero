// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { mountCutStitchButton } from './cutStitchButton';

it('cuts out the last Sandbox stitch and shows only when there is one to cut', () => {
  const host = document.createElement('div');
  let removed = 0;
  const cut = mountCutStitchButton({ removeLastSandbox: () => true, onRemoved: () => removed++, host });
  expect(host.firstChild).toBe(cut.button);
  cut.update({ sandboxSkin: true, courseActive: false, completed: 0 });
  expect(cut.button.hidden).toBe(true);
  cut.update({ sandboxSkin: true, courseActive: false, completed: 1 });
  expect(cut.button.hidden).toBe(false);
  cut.update({ sandboxSkin: true, courseActive: true, completed: 1 });
  expect(cut.button.hidden).toBe(true);
  cut.button.click();
  expect(removed).toBe(1);
});
