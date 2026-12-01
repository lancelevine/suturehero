import { expect, it } from 'vitest';
import { buildScorecard } from './scorecard';
import { appendScorecard, describeFirstPassBySite, describePathTrend, loadScorecardHistory, MAX_SCORECARD_HISTORY, tierTrend } from './scorecardHistory';

const memory = () => {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};

it('saves measured areas and compares the next session with the last one', () => {
  const storage = memory();
  const cards = buildScorecard([{ metric: 'biteDepth', level: 'fair', text: '' }, { metric: 'deadSpace', level: 'good', text: '' }]);
  const history = appendScorecard(storage, cards);
  expect(history[0].tiers).toEqual({ 'Bite placement': 'bronze' });
  expect(tierTrend(history, 'Bite placement', 'gold')).toBe('up');
  expect(tierTrend(history, 'Bite placement', null)).toBe('down');
  expect(tierTrend(history, 'Bite placement', 'bronze')).toBe('same');
  expect(tierTrend(history, 'Efficiency', 'gold')).toBeNull();
  for (let i = 0; i < MAX_SCORECARD_HISTORY + 3; i++) appendScorecard(storage, cards);
  expect(loadScorecardHistory(storage)).toHaveLength(MAX_SCORECARD_HISTORY);
});

it('describes the path-per-stitch trend across saved sessions', () => {
  const storage = memory();
  const cards = buildScorecard([]);
  appendScorecard(storage, cards, new Date(), 12);
  expect(describePathTrend(loadScorecardHistory(storage))).toBe('');
  appendScorecard(storage, cards, new Date());
  appendScorecard(storage, cards, new Date(), 9);
  expect(describePathTrend(loadScorecardHistory(storage))).toBe('Path per stitch over 2 saved sessions: 12.0 → 9.0 cm (more economical)');
});

it('reports the first-pass rate per site across saved sessions', () => {
  const storage = memory();
  const cards = buildScorecard([]);
  expect(describeFirstPassBySite(loadScorecardHistory(storage))).toBe('');
  appendScorecard(storage, cards, new Date(), null, { firstPassRate: 0.6, site: 'face' });
  appendScorecard(storage, cards, new Date(), null, { firstPassRate: 0.8, site: 'forearm' });
  appendScorecard(storage, cards, new Date(), null, { firstPassRate: 0.9, site: 'face' });
  expect(describeFirstPassBySite(loadScorecardHistory(storage))).toBe('First-pass rate by site: face 60% → 90%, forearm 80%');
});
