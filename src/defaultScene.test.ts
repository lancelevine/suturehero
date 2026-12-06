import { expect, it } from 'vitest';
import { defaultSceneSearch } from './defaultScene';

it('opens the hand with the measured skin when the address has no settings', () => {
  expect(defaultSceneSearch('', false)).toBe('?caseBuilder=1&bodyModel=mesh&site=hand&skinShape=field&woundShape=random');
  expect(defaultSceneSearch('?', false)).not.toBeNull();
});
it('leaves explicit settings and automated checks alone', () => {
  expect(defaultSceneSearch('?scene=pad', false)).toBeNull();
  expect(defaultSceneSearch('?environment=skin', false)).toBeNull();
  expect(defaultSceneSearch('', true)).toBeNull();
});
