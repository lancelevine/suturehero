import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILE, SCORES_KEY, SCORING_VERSION, history, leaderboard, loadProfile, loadScores, personalBest, saveProfile, saveScore } from './scoreHistory';
import type { GameSummary } from './gameScore';

const memory = () => { const data = new Map<string, string>(); return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) }; };
const summary = (score: number): GameSummary => ({ score, stars: 2, accuracy: 70, longestStreak: 3, failed: false, grades: [] });

describe('score history', () => {
  it('saves results with build and scoring version and reads them back', () => {
    const storage = memory();
    saveScore(storage, 'targeting', 'Ana', summary(400), 95, '0.307', new Date('2026-11-30T10:00:00Z'));
    const [record] = loadScores(storage);
    expect(record).toMatchObject({ drill: 'targeting', profile: 'Ana', score: 400, build: '0.307', scoringVersion: SCORING_VERSION, at: '2026-11-30T10:00:00.000Z' });
  });

  it('ranks each profile by its best score for one drill', () => {
    const storage = memory();
    saveScore(storage, 'targeting', 'Ana', summary(300), 90, '0.307');
    saveScore(storage, 'targeting', 'Ana', summary(500), 90, '0.307');
    saveScore(storage, 'targeting', 'Ben', summary(450), 90, '0.307');
    saveScore(storage, 'knots', 'Ben', summary(900), 90, '0.307');
    const board = leaderboard(loadScores(storage), 'targeting');
    expect(board.map((r) => [r.profile, r.score])).toEqual([['Ana', 500], ['Ben', 450]]);
    expect(history(loadScores(storage), 'targeting', 'Ana')).toHaveLength(2);
    expect(personalBest(loadScores(storage), 'targeting', 'Ana')?.score).toBe(500);
  });

  it('leaves results from other scoring versions out of the leaderboard', () => {
    const storage = memory();
    storage.setItem(SCORES_KEY, JSON.stringify([{ drill: 'targeting', profile: 'Old', score: 9999, stars: 3, accuracy: 100, seconds: 1, at: '', build: '0.1', scoringVersion: SCORING_VERSION - 1 }]));
    expect(leaderboard(loadScores(storage), 'targeting')).toEqual([]);
  });

  it('survives corrupt or blocked storage', () => {
    const corrupt = memory();
    corrupt.setItem(SCORES_KEY, '{not json');
    expect(loadScores(corrupt)).toEqual([]);
    const blocked = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
    expect(loadProfile(blocked)).toBe(DEFAULT_PROFILE);
    expect(saveScore(blocked, 'knots', 'Ana', summary(10), 5, '0.307').score).toBe(10);
  });

  it('keeps a trimmed profile name', () => {
    const storage = memory();
    expect(saveProfile(storage, '  Dr Lee  ')).toBe('Dr Lee');
    expect(loadProfile(storage)).toBe('Dr Lee');
  });
});
