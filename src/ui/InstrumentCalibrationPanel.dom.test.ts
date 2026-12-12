// @vitest-environment happy-dom
import {expect,it} from 'vitest';
import {mountCalibrationPanel} from './InstrumentCalibrationPanel';

it('shows Tracking setup as its own tab only once setup controls are attached', () => {
  const host = document.createElement('aside');
  document.body.append(host);
  const panel = mountCalibrationPanel(host);
  expect(host.querySelector('[data-calibration-pane="setup"]')).toBeNull();

  const setup = document.createElement('div');
  setup.id = 'setup-controls';
  panel.attachSetupControls(setup);
  expect(host.querySelector('[data-calibration-pane="setup"]')?.textContent).toBe('Tracking setup');

  panel.showPane('setup');
  const section = host.querySelector<HTMLElement>('[data-calibration-section="setup"]')!;
  expect(section.hidden).toBe(false);
  expect(section.contains(setup)).toBe(true);
  // Per-instrument blocks are hidden on the setup tab; the tab row stays.
  const tabRow = host.querySelector('[data-calibration-pane]')!.parentElement!;
  expect(tabRow.closest('[hidden]')).toBeNull();
  expect(host.querySelector<HTMLElement>('[data-calibration-section="pose"]')!.hidden).toBe(true);

  // Re-rendering for another tab keeps the same setup element and shows the per-instrument blocks again.
  panel.showPane('pose');
  expect(section.isConnected ? section.hidden : true).toBe(true);
  expect(host.querySelector<HTMLElement>('[data-calibration-section="pose"]')!.hidden).toBe(false);
  expect(setup.isConnected).toBe(true);
});
