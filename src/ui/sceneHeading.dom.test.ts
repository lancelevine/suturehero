// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { updateSceneHeading } from './sceneHeading';

it('names the scene and the toolbar mode', () => {
  document.body.innerHTML = '<div class="scene-heading"><h2></h2></div><div class="toolbar"><span><i></i> Old <b></b></span></div>';
  const find = (selector: string) => document.querySelector(selector);
  updateSceneHeading(find, null, true);
  expect(find('.scene-heading h2')!.textContent).toBe('Sandbox');
  expect(find('.toolbar > span')!.textContent).toBe(' Sandbox ');
  updateSceneHeading(find, 'Artery', false);
  expect(find('.scene-heading h2')!.textContent).toBe('Artery anastomosis · one stitch');
  expect(find('.toolbar > span')!.textContent).toBe(' Guided stitch ');
  updateSceneHeading(find, null, false);
  expect(find('.scene-heading h2')!.textContent).toBe('Simple interrupted suture');
});
