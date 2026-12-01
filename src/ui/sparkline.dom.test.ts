// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { renderSparkline, sparklinePath } from './sparkline';
import { symmetrySeries } from './enduranceChart';

it('draws a path from min at the bottom to max at the top', () => {
  expect(sparklinePath([1])).toBe('');
  expect(sparklinePath([0, 1], 10, 10)).toBe('M0.0,10.0 L10.0,0.0');
});

it('labels the first and last values', () => {
  const host = document.createElement('div');
  renderSparkline(host, 'Tremor', [0.1, 0.3], (v) => v.toFixed(1));
  expect(host.textContent).toContain('Tremor 0.1 → 0.3');
  expect(host.querySelector('path')!.getAttribute('d')).toMatch(/^M/);
});

it('turns passes into symmetry values, skipping unfinished ones', () => {
  expect(symmetrySeries([{ entryEdge: 1, exitEdge: 1 }, { entryEdge: 1, exitEdge: null }])).toEqual([0]);
});
