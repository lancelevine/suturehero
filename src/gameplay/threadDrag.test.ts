import { expect, it } from 'vitest';
import { DRAG_MIN_SECONDS, FIELD_DISTANCE, pointsOnField, ThreadDragCheck } from './threadDrag';

const lying = (n: number, x = FIELD_DISTANCE + 0.1) => Array.from({ length: n }, () => ({ x, y: 0 }));

it('counts a taut pull with thread lying out on the field once per episode', () => {
  expect(pointsOnField([...lying(3), { x: 0, y: 0 }, { x: 1, y: 1 }], 0)).toBe(3);
  const check = new ThreadDragCheck();
  check.update(lying(5), 0, 1, DRAG_MIN_SECONDS / 2);
  expect(check.count).toBe(0);
  check.update(lying(5), 0, 1, DRAG_MIN_SECONDS);
  check.update(lying(5), 0, 1, 1);
  expect(check.count).toBe(1);
  check.update(lying(5), 0, 0.2, 0.1);
  check.update(lying(5), 0, 1, 1);
  expect(check.count).toBe(2);
  check.update(lying(5, 0), 0, 1, 1);
  expect(check.count).toBe(2);
});
