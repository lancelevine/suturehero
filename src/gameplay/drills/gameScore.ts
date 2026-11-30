/**
 * Game layer shared by the skill drills (2026-11-30, roadmap work order step 2): per-action grades,
 * streak and multiplier, a performance meter, a score and stars. Accuracy always outweighs speed:
 * the time bonus is small and capped, so a fast sloppy run cannot beat a careful one.
 * All thresholds are illustrative teaching values, not validated benchmarks.
 */
export type Grade = 'perfect' | 'good' | 'off';

export const POINTS: Record<Grade, number> = { perfect: 100, good: 50, off: 0 };
/** Hits in a row (perfect or good) needed for each step up in multiplier. */
export const STREAK_PER_MULTIPLIER = 3;
export const MAX_MULTIPLIER = 4;
/** Performance meter change per action (meter runs 0–1 and starts at 0.5). */
export const METER_STEP: Record<Grade, number> = { perfect: 0.1, good: 0.04, off: -0.2 };
export const METER_START = 0.5;
/** Largest share of the score the time bonus can add (accuracy first). */
export const MAX_TIME_BONUS_SHARE = 0.1;
/** Average points per action (out of 100) needed for one, two and three stars. */
export const STAR_THRESHOLDS = [40, 65, 85] as const;

export interface GameSummary {
  score: number;
  stars: 0 | 1 | 2 | 3;
  accuracy: number;
  longestStreak: number;
  failed: boolean;
  grades: Grade[];
}

export class GameScore {
  private grades: Grade[] = [];
  private pointsTotal = 0;
  streak = 0;
  longestStreak = 0;
  meter = METER_START;
  /** True once the meter has emptied: the run failed. */
  failed = false;

  get multiplier() { return Math.min(MAX_MULTIPLIER, 1 + Math.floor(this.streak / STREAK_PER_MULTIPLIER)); }
  get score() { return this.pointsTotal; }
  get actions() { return this.grades.length; }
  /** Average base points per action (0–100), independent of streaks and time. */
  get accuracy() { return this.grades.length ? this.grades.reduce((sum, g) => sum + POINTS[g], 0) / this.grades.length : 0; }

  record(grade: Grade) {
    this.streak = grade === 'off' ? 0 : this.streak + 1;
    this.longestStreak = Math.max(this.longestStreak, this.streak);
    this.pointsTotal += POINTS[grade] * this.multiplier;
    this.grades.push(grade);
    this.meter = Math.min(1, Math.max(0, this.meter + METER_STEP[grade]));
    if (this.meter === 0) this.failed = true;
    return { grade, multiplier: this.multiplier, streak: this.streak };
  }

  /** Final result. `seconds` vs `parSeconds` adds at most MAX_TIME_BONUS_SHARE of the score. */
  summary(seconds: number, parSeconds: number): GameSummary {
    const speed = parSeconds > 0 && seconds > 0 ? Math.min(1, Math.max(0, (parSeconds - seconds) / parSeconds)) : 0;
    const score = Math.round(this.pointsTotal * (1 + MAX_TIME_BONUS_SHARE * speed));
    const accuracy = this.accuracy;
    const stars = this.failed ? 0 : (STAR_THRESHOLDS.filter((t) => accuracy >= t).length as 0 | 1 | 2 | 3);
    return { score, stars, accuracy, longestStreak: this.longestStreak, failed: this.failed, grades: [...this.grades] };
  }
}
