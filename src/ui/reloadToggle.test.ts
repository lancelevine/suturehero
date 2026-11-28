import { describe, expect, it } from 'vitest';
import { isToggleOn, toggledUrl } from './reloadToggle';

describe('reload toggle', () => {
  it('reads and flips a URL setting', () => {
    expect(isToggleOn('?wound=jagged', 'wound', 'jagged')).toBe(true);
    expect(isToggleOn('?wound=stellate', 'wound', 'jagged')).toBe(false);
    expect(toggledUrl('https://x/app/?a=1', 'wound', 'jagged', false)).toBe('https://x/app/?a=1&wound=jagged');
    expect(toggledUrl('https://x/app/?a=1&wound=jagged', 'wound', 'jagged', true)).toBe('https://x/app/?a=1');
  });
});
