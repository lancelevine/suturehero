import { expect, it } from 'vitest';
import { rightToolName } from './toolNames';

it('names the right-hand tool by scene, scissors and handedness', () => {
  expect(rightToolName(true, true, false)).toBe('Westcott scissors');
  expect(rightToolName(true, false, false)).toBe('Mayo scissors');
  expect(rightToolName(false, true, true)).toBe('Castroviejo driver');
  expect(rightToolName(false, false, true)).toBe('Left needle driver');
  expect(rightToolName(false, false, false)).toBe('Right needle driver');
});
