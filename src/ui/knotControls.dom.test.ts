// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { updateKnotControls } from './knotControls';

it('shows the note for the active knot mode and hides grip settings while tying', () => {
  document.body.innerHTML = '<button id="knot-action"></button><div class="grip-settings"></div><p id="free-note"></p><p id="knot-note"></p>';
  const find = (selector: string) => document.querySelector(selector);
  const label = { loadTestActive: true, releaseCheckState: 'idle', knotPhase: 'idle', technique: undefined, throws: 0 } as Parameters<typeof updateKnotControls>[1]['label'];
  updateKnotControls(find, { canKnotAction: false, label, guidedKnot: false, freeKnot: true, positioningSkin: false });
  expect(find('#knot-action')!.textContent).toBe('Pull check active');
  expect((find('#knot-action') as HTMLButtonElement).disabled).toBe(true);
  expect((find('.grip-settings') as HTMLElement).hidden).toBe(true);
  expect((find('#free-note') as HTMLElement).hidden).toBe(false);
  expect((find('#knot-note') as HTMLElement).hidden).toBe(true);
  updateKnotControls(find, { canKnotAction: true, label, guidedKnot: false, freeKnot: false, positioningSkin: false });
  expect((find('.grip-settings') as HTMLElement).hidden).toBe(false);
});
