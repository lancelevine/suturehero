import { expect, it } from 'vitest';
import { ELLIPSE_RATIO, EllipseMarks, ellipseAxes } from './EllipseMarks';

it('outlines a 3:1 ellipse along the wound with dog-ear marks at both ends', () => {
  const { halfLength, halfWidth } = ellipseAxes({ min: -1.2, max: 1.2 });
  expect(halfLength / halfWidth).toBeCloseTo(ELLIPSE_RATIO);
  const marks = new EllipseMarks(0);
  expect(marks.root.children.filter((c) => c.name === 'ellipse-dog-ear')).toHaveLength(2);
  expect(marks.root.visible).toBe(false);
});
