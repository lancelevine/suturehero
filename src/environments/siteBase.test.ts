import { expect, it } from 'vitest';
import { BASE_TOP, caseBuilderRequested, describeBaseHit, siteBase } from './siteBase';

it('maps sites to their base layer, defaulting to muscle', () => {
  expect(siteBase('scalp')).toBe('muscle');
  expect(siteBase('hand')).toBe('muscle');
  expect(siteBase(undefined)).toBe('muscle');
  expect(describeBaseHit('bone')).toMatch(/bone/);
  expect(caseBuilderRequested('?caseBuilder=1')).toBe(true);
  expect(caseBuilderRequested('')).toBe(false);
  expect(BASE_TOP).toBeGreaterThan(0.04);
});
