import { describe, expect, it } from 'vitest';
import { MODE_CARDS, modeCardViews } from './modeCards';
import { SCORING_VERSION, type ScoreRecord } from './drills/scoreHistory';

const record = (drill: string, profile: string, score: number): ScoreRecord => ({ drill, profile, score, stars: 2, accuracy: 70, seconds: 60, at: '', build: '', scoringVersion: SCORING_VERSION });

describe('mode cards', () => {
  it('lists every mode once with a link on this page', () => {
    const views = modeCardViews([], 'Trainee', 'https://example.test/suturehero/index.html?x=1');
    expect(new Set(views.map((v) => v.id)).size).toBe(MODE_CARDS.length);
    expect(views.find((v) => v.id === 'targeting')!.href).toBe('https://example.test/suturehero/index.html?environment=skin&exercise=targeting');
    expect(views.find((v) => v.id === 'case')!.href).toMatch(/[?&]case=[a-z-]+/);
  });

  it("shows the current profile's best on drill cards only", () => {
    const views = modeCardViews([record('targeting', 'Ana', 500), record('targeting', 'Ben', 700)], 'Ana', 'https://example.test/');
    expect(views.find((v) => v.id === 'targeting')!.best).toEqual({ score: 500, stars: 2 });
    expect(views.find((v) => v.id === 'knots')!.best).toBeUndefined();
    expect(views.find((v) => v.id === 'sandbox')!.best).toBeUndefined();
  });
});
