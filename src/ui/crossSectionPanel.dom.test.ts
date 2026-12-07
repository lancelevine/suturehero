// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { mountCrossSectionPanel } from './crossSectionPanel';

it('shows the toggle only in the skin scene and draws only while the panel is shown', () => {
  document.body.innerHTML = '<label><input id="show-cross-section" type="checkbox"></label><div id="cross-section"><canvas id="cross-section-canvas"></canvas><p id="cross-section-readout"></p></div>';
  const update = mountCrossSectionPanel();
  const toggle = document.querySelector('#show-cross-section') as HTMLInputElement;
  const panel = document.querySelector('#cross-section') as HTMLElement;
  const source = vi.fn(() => { throw new Error('drawn'); });
  update(false, source);
  expect(toggle.parentElement!.hidden).toBe(true);
  expect(panel.hidden).toBe(true);
  update(true, source);
  expect(toggle.parentElement!.hidden).toBe(false);
  expect(panel.hidden).toBe(true);
  expect(source).not.toHaveBeenCalled();
  toggle.checked = true;
  expect(() => update(true, source)).toThrow('drawn');
  expect(panel.hidden).toBe(false);
});
