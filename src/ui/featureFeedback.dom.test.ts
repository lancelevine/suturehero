// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { FEEDBACK_STORAGE_KEY, feedbackExport, loadFeedback, mountFeatureFeedback, SWITCHED_FEATURES, tryUrl } from './featureFeedback';

const fakeLocation = (search: string) => ({ search, href: `http://x/${search}` }) as unknown as Location;

it('is off unless asked', () => {
  expect(mountFeatureFeedback('0.375', document, fakeLocation(''), null)).toBeNull();
});

it('lists every switched feature, saves ratings and comments', () => {
  const store = new Map<string, string>();
  const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } as unknown as Storage;
  const panel = mountFeatureFeedback('0.375', document, fakeLocation('?feedback=1'), storage)!;
  const rows = panel.querySelectorAll('.feature-feedback-row');
  expect(rows.length).toBe(SWITCHED_FEATURES.length);
  const row = panel.querySelector('[data-feature="sutureMemory"]')!;
  const select = row.querySelector('select')!;
  select.value = '4';
  select.dispatchEvent(new Event('change'));
  const text = row.querySelector('textarea')!;
  text.value = 'Curl looks right';
  text.dispatchEvent(new Event('input'));
  const saved = loadFeedback(storage);
  expect(saved.sutureMemory).toEqual({ rating: 4, comment: 'Curl looks right' });
  expect(store.has(FEEDBACK_STORAGE_KEY)).toBe(true);
  expect(row.querySelector('a')!.getAttribute('href')).toContain('sutureMemory=1');
});

it('exports dates only and every feature', () => {
  const file = feedbackExport({ dogEars: { rating: 2, comment: 'too big' } }, '0.375', new Date('2026-12-05T15:00:00Z'));
  expect(file.date).toBe('2026-12-05');
  expect(file.features.find((f) => f.id === 'dogEars')).toMatchObject({ rating: 2, comment: 'too big' });
  expect(file.features.find((f) => f.id === 'knotSlide')!.rating).toBeNull();
  expect(tryUrl('http://x/?a=1', SWITCHED_FEATURES[0])).toBe('http://x/?a=1&caseBuilder=1&feedback=1');
});
