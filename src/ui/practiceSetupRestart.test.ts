import { expect, test } from 'vitest';
import { setupRestartUrl } from './practiceSetupRestart';

const base = { skin: 'adult', needle: 'p3', suture: 'nylon', size: '4-0', environment: 'skin', target: 'artery', technique: 'surgeon', knot: 'default' };

test('the restart address carries every setup choice and the body-site sliders', () => {
  const url = new URL(setupRestartUrl('https://example.test/?demo=1', { ...base, site: { id: 'face', thick: 0.8, tough: 1, tension: 1.2 } }));
  expect(url.searchParams.get('demo')).toBe('1');
  expect(url.searchParams.get('suture')).toBe('nylon');
  expect(url.searchParams.get('site')).toBe('face');
  expect(url.searchParams.get('thick')).toBe('0.8');
  expect(url.searchParams.get('tension')).toBe('1.2');
});

test('without a body site the site settings are removed', () => {
  const url = new URL(setupRestartUrl('https://example.test/?site=face&thick=2&tough=1&tension=1', base));
  expect(['site', 'thick', 'tough', 'tension'].map((k) => url.searchParams.has(k))).toEqual([false, false, false, false]);
  expect(url.searchParams.get('technique')).toBe('surgeon');
});
