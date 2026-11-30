import type { GameSummary } from '../gameplay/drills/gameScore';
import { leaderboard, loadProfile, loadScores, personalBest, saveScore } from '../gameplay/drills/scoreHistory';

/** Saves a finished drill under the current profile (once) and describes best and rank for the instruction line. */
export function recordDrillResult(drill: string, summary: GameSummary, seconds: number): string {
  const storage = (() => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } })();
  const profile = loadProfile(storage);
  const build = typeof document === 'undefined' ? '' : document.querySelector('.version')?.textContent?.trim() ?? '';
  saveScore(storage, drill, profile, summary, seconds, build);
  const scores = loadScores(storage);
  const best = personalBest(scores, drill, profile);
  const board = leaderboard(scores, drill);
  const rank = board.findIndex((r) => r.profile === profile) + 1;
  const newBest = best?.score === summary.score ? ' · new personal best!' : ` · best ${best?.score ?? summary.score}`;
  return `${profile}${newBest}${rank ? ` · rank ${rank}/${board.length} on this device` : ''}`;
}
