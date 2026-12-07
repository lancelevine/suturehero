import { expect, it } from 'vitest';
import { hideWhenFinished } from './finishedCourseView';

it('puts the needle away and hides the guides only when the course is finished', () => {
  const needle = { visible: true };
  const guides = [{ visible: true }, { visible: false }];
  hideWhenFinished(false, needle, guides);
  expect([needle.visible, guides[0].visible]).toEqual([true, true]);
  hideWhenFinished(true, needle, guides);
  expect([needle.visible, ...guides.map((g) => g.visible)]).toEqual([false, false, false]);
});
