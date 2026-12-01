import { expect, it } from 'vitest';
import { ApexMarks } from './ApexMarks';

it('marks both ends of the wound on the skin', () => {
  const marks = new ApexMarks(0.2, { min: -1, max: 1 });
  expect(marks.root.children.map((c) => c.position.z)).toEqual([-1, 1]);
  expect(marks.root.children.every((c) => c.position.y > 0.2)).toBe(true);
});
