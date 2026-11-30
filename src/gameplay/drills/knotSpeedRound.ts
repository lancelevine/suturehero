import { GameScore, type Grade, type GameSummary } from './gameScore';

/**
 * Knot speed round (2026-11-30, work order step 2): tie KNOTS_PER_ROUND knots; each is graded on quality first
 * (secure, square, lying flat), and time only adds the game layer's small capped bonus. Quality checks come from
 * the existing knot review; par times are illustrative teaching values.
 */
export const KNOTS_PER_ROUND = 3;
/** Par time per knot (s) for the time bonus. */
export const PAR_SECONDS_PER_KNOT = 40;

export interface KnotQuality {
  /** Enough good throws to hold (the knot review's "secure"). */
  secure: boolean;
  /** Square (alternating) rather than granny. */
  square: boolean;
  /** Seated flat on the skin. */
  flat: boolean;
}

export function gradeKnot(quality: KnotQuality): Grade {
  if (!quality.secure) return 'off';
  const flaws = Number(!quality.square) + Number(!quality.flat);
  if (flaws === 0) return 'perfect';
  return flaws === 1 ? 'good' : 'off';
}

export interface KnotResult { grade: Grade; seconds: number; quality: KnotQuality; streak: number; multiplier: number }

export class KnotSpeedRound {
  readonly game = new GameScore();
  readonly results: KnotResult[] = [];

  constructor(readonly knots = KNOTS_PER_ROUND) {}

  get finished() { return this.results.length >= this.knots || this.game.failed; }
  get totalSeconds() { return this.results.reduce((sum, r) => sum + r.seconds, 0); }

  recordKnot(quality: KnotQuality, seconds: number): KnotResult | undefined {
    if (this.finished) return undefined;
    const { grade, streak, multiplier } = this.game.record(gradeKnot(quality));
    const result = { grade, seconds, quality, streak, multiplier };
    this.results.push(result);
    return result;
  }

  summary(): GameSummary {
    return this.game.summary(this.totalSeconds, PAR_SECONDS_PER_KNOT * this.knots);
  }
}

export function describeKnotResult(result: KnotResult, index: number, total: number): string {
  const label = result.grade === 'perfect' ? 'Perfect' : result.grade === 'good' ? 'Good' : 'Off';
  const flaws = [!result.quality.secure && 'not secure', !result.quality.square && 'not square', !result.quality.flat && 'not flat'].filter(Boolean);
  const detail = flaws.length ? ` (${flaws.join(', ')})` : '';
  return `Knot ${index}/${total} · ${label}${detail} · ${result.seconds.toFixed(1)} s`;
}
