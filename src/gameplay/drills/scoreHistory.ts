import type { GameSummary } from './gameScore';

/**
 * Score history and on-device leaderboard (2026-11-30, work order step 2). Several trainees can share one rig:
 * each result is saved under a profile name with its date, app build and scoring version. Leaderboards compare
 * only results from the same drill and scoring version, so a change to the scoring rules never mixes old and new
 * scores. Stored in this browser only (`suturehero.scores.v1`).
 */
export const SCORES_KEY = 'suturehero.scores.v1';
export const PROFILE_KEY = 'suturehero.profile.v1';
/** Bump when a drill's grading rules change, so leaderboards restart instead of mixing rules. */
export const SCORING_VERSION = 1;
/** Results kept per browser (oldest dropped first). */
export const MAX_RESULTS = 500;
export const DEFAULT_PROFILE = 'Trainee';

export interface ScoreRecord {
  drill: string;
  profile: string;
  score: number;
  stars: number;
  accuracy: number;
  seconds: number;
  /** ISO date-time of the result. */
  at: string;
  build: string;
  scoringVersion: number;
}

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

export function loadScores(storage: Storage | null): ScoreRecord[] {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(SCORES_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isRecord) : [];
  } catch {
    return [];
  }
}

function isRecord(value: unknown): value is ScoreRecord {
  const r = value as ScoreRecord;
  return !!r && typeof r.drill === 'string' && typeof r.profile === 'string' && Number.isFinite(r.score) && Number.isFinite(r.scoringVersion);
}

export function saveScore(storage: Storage | null, drill: string, profile: string, summary: GameSummary, seconds: number, build: string, at = new Date()): ScoreRecord {
  const record: ScoreRecord = {
    drill, profile, score: summary.score, stars: summary.stars, accuracy: Math.round(summary.accuracy), seconds: Math.round(seconds),
    at: at.toISOString(), build, scoringVersion: SCORING_VERSION,
  };
  const scores = [...loadScores(storage), record].slice(-MAX_RESULTS);
  try { storage?.setItem(SCORES_KEY, JSON.stringify(scores)); } catch { /* storage full or blocked: result still shown */ }
  return record;
}

/** Best result per profile for one drill (current scoring version), highest score first. */
export function leaderboard(scores: readonly ScoreRecord[], drill: string, limit = 10): ScoreRecord[] {
  const best = new Map<string, ScoreRecord>();
  for (const r of scores) {
    if (r.drill !== drill || r.scoringVersion !== SCORING_VERSION) continue;
    const current = best.get(r.profile);
    if (!current || r.score > current.score) best.set(r.profile, r);
  }
  return [...best.values()].sort((a, b) => b.score - a.score || a.seconds - b.seconds).slice(0, limit);
}

/** One profile's results for a drill, oldest first (learning curve). */
export function history(scores: readonly ScoreRecord[], drill: string, profile: string): ScoreRecord[] {
  return scores.filter((r) => r.drill === drill && r.profile === profile && r.scoringVersion === SCORING_VERSION);
}

export function personalBest(scores: readonly ScoreRecord[], drill: string, profile: string): ScoreRecord | undefined {
  return history(scores, drill, profile).reduce<ScoreRecord | undefined>((best, r) => (!best || r.score > best.score ? r : best), undefined);
}

export function loadProfile(storage: Storage | null): string {
  try { return storage?.getItem(PROFILE_KEY)?.trim() || DEFAULT_PROFILE; } catch { return DEFAULT_PROFILE; }
}

export function saveProfile(storage: Storage | null, name: string) {
  const clean = name.trim().slice(0, 40) || DEFAULT_PROFILE;
  try { storage?.setItem(PROFILE_KEY, clean); } catch { /* ignore */ }
  return clean;
}
