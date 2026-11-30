import { recordDrillResult } from './drillResults';
import { KnotTimer } from '../gameplay/knotTimer';
import { assessKnot } from '../gameplay/stitchOutcome';
import { KnotSpeedRound, describeKnotResult, type KnotResult } from '../gameplay/drills/knotSpeedRound';
import type { ThrowRecord } from '../suture/KnotTechnique';

/** Knot speed round wiring (?exercise=knots): times each instrument tie and grades it on quality first. */
export interface KnotDrillSession {
  clock: { secondsSoFar: number };
  freeKnot: { active: boolean; lockSeated: boolean; seatedThrows: number; sequence?: { throws: readonly ThrowRecord[]; locked: boolean } };
}

/** Same "finished" rule as the knot timer note: locked, seated, at least three throws. */
export const MIN_THROWS = 3;

export function mountKnotSpeedDrill(session: KnotDrillSession) {
  const round = new KnotSpeedRound();
  const timer = new KnotTimer();
  let last: KnotResult | undefined;
  let saved = '';

  const note = () => {
    const free = session.freeKnot;
    const throws = free.sequence?.throws ?? [];
    const now = session.clock.secondsSoFar;
    const seconds = timer.update(now, free.active, free.lockSeated && throws.length >= MIN_THROWS);
    if (seconds !== null) {
      const secure = assessKnot(throws, free.seatedThrows).security === 'secure';
      last = round.recordKnot({ secure, square: !!free.sequence?.locked, flat: free.seatedThrows >= throws.length }, seconds) ?? last;
    }
    if (round.finished) {
      const result = round.summary();
      saved ||= recordDrillResult('knots', result, round.totalSeconds, 'Knot speed round');
      const stars = '★'.repeat(result.stars) + '☆'.repeat(3 - result.stars);
      return `Knot round ${result.failed ? 'failed' : 'complete'} · ${stars} · score ${result.score} · ${round.totalSeconds.toFixed(0)} s total · ${saved} · `;
    }
    const lastText = last ? ` · ${describeKnotResult(last, round.results.length, round.knots)}` : '';
    const running = timer.startedAt !== null && timer.lastSeconds === null ? ` · ${(now - timer.startedAt).toFixed(0)} s` : '';
    return `Knot round ${round.results.length + 1}/${round.knots} · tie three square throws and seat them${running} · score ${round.game.score}${lastText} · `;
  };

  return { round, note };
}
