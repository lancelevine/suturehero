import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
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
it('keeps the realistic hand when only camera-tracking settings are given', () => {
  expect(defaultSceneSearch('?markerContrast=local', false)).toBe('?caseBuilder=1&bodyModel=mesh&site=hand&skinShape=field&woundShape=random&markerContrast=local');
  expect(defaultSceneSearch('?monoFit=single&stereoFallback=classic', false)).toContain('bodyModel=mesh');
  expect(defaultSceneSearch('?markerContrast=local&scene=pad', false)).toBeNull();
  expect(defaultSceneSearch('?monoDepth=face&edgeGamma=1', false)).toBe('?caseBuilder=1&bodyModel=mesh&site=hand&skinShape=field&woundShape=random&monoDepth=face&edgeGamma=1');
});

describe('inline default-scene script in index.html', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const script = html.match(/<script>([\s\S]*?)<\/script>/)![1];
  const run = (search: string, automated = false) => {
    let replaced: string | null = null;
    const location = { search, pathname: '/suturehero/', hash: '' };
    const history = { state: null, replaceState: (_s: unknown, _t: string, url: string) => { replaced = url; } };
    new Function('location', 'history', 'navigator', script)(location, history, { webdriver: automated });
    return replaced === null ? null : (replaced as string).slice('/suturehero/'.length);
  };
  it('matches defaultSceneSearch', () => {
    for (const search of ['', '?markerContrast=local', '?monoDepth=face&edgeGamma=1', '?scene=pad', '?markerContrast=local&scene=pad']) {
      expect(run(search), search).toBe(defaultSceneSearch(search, false));
    }
    expect(run('', true)).toBeNull();
  });
});
