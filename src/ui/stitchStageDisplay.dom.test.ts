// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { createStitchStageDisplay } from './stitchStageDisplay';

it('writes the stage and quality lines, the complete flag and the current step', () => {
  document.body.innerHTML = '<p id="stitch-stage"></p><p id="stitch-quality"></p><li data-stitch-step="1"></li><li data-stitch-step="2"></li>';
  const update = createStitchStageDisplay(Array.from(document.querySelectorAll<HTMLElement>('[data-stitch-step]')));
  const find = (selector: string) => document.querySelector(selector);
  update(find, { stage: '2 Pass the needle', feedback: ['Good angle'], complete: false, labFinished: false }, ['Release hold: 50%']);
  expect(find('#stitch-stage')!.textContent).toBe('2 Pass the needle');
  expect(find('#stitch-quality')!.textContent).toBe('Good angle · Release hold: 50%');
  expect((find('#stitch-stage') as HTMLElement).dataset.complete).toBe('false');
  const marked = document.querySelectorAll<HTMLElement>('[data-stitch-step]');
  expect(marked[1].outerHTML).not.toBe(marked[0].outerHTML);
});
