import { describe, expect, it } from 'vitest';
import { STELLATE_LIMBS, StellateMarks } from './StellateMarks';

describe('stellate marks', () => {
  it('draws one limb per entry, hidden until enabled', () => {
    const marks = new StellateMarks(0.41);
    expect(marks.root.children).toHaveLength(STELLATE_LIMBS.length);
    expect(marks.root.visible).toBe(false);
  });
});
