import { describe, expect, it } from 'vitest';
import { resultRows } from './drillResultPanel';
import type { GameSummary } from '../gameplay/drills/gameScore';

const summary: GameSummary = { score: 640, stars: 3, accuracy: 91.4, longestStreak: 5, failed: false, grades: [] };

describe('drill result rows', () => {
  it('lists stars, score with best, accuracy, streak, time and rank', () => {
    const rows = Object.fromEntries(resultRows({ title: 'Needle targeting', summary, seconds: 83.6, profile: 'Ana', newBest: true, best: 640, rank: 1, of: 3 }));
    expect(rows).toEqual({ Result: '★★★', Score: '640 · new personal best!', Accuracy: '91 / 100', 'Longest streak': '5', Time: '84 s', Rank: '1 of 3 on this device (Ana)' });
  });

  it('says when the run failed and shows the earlier best', () => {
    const rows = Object.fromEntries(resultRows({ title: 'Knot speed round', summary: { ...summary, failed: true, stars: 0 }, seconds: 10, profile: 'Ben', newBest: false, best: 900, rank: 2, of: 2 }));
    expect(rows.Result).toBe('Failed: the meter ran out');
    expect(rows.Score).toBe('640 · best 900');
  });
});
