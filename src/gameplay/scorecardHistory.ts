import type { DomainCard, ScorecardDomain } from './scorecard';

/** Scorecard history (2026-12-01): each saved Sandbox session's tier per area, kept in this browser,
 * so the scorecard can show whether an area went up or down since the last saved session. */
export const SCORECARD_HISTORY_KEY = 'suturehero.scorecardHistory.v1';
/** Saved sessions kept. */
export const MAX_SCORECARD_HISTORY = 50;

type Tier = DomainCard['tier'];
export interface ScorecardEntry { at: string; tiers: Partial<Record<ScorecardDomain, Tier>> }
type StorageLike = Pick<Storage, 'getItem' | 'setItem'> | null;

const RANK = { gold: 3, silver: 2, bronze: 1 } as const;
const rank = (tier: Tier | undefined) => (tier ? RANK[tier] : 0);

export function loadScorecardHistory(storage: StorageLike): ScorecardEntry[] {
  try {
    const parsed = JSON.parse(storage?.getItem(SCORECARD_HISTORY_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Saves the measured areas' tiers (areas with no findings are left out). */
export function appendScorecard(storage: StorageLike, cards: readonly DomainCard[], at = new Date()) {
  const tiers: ScorecardEntry['tiers'] = {};
  for (const card of cards) if (card.findings.length) tiers[card.domain] = card.tier;
  const history = [...loadScorecardHistory(storage), { at: at.toISOString(), tiers }].slice(-MAX_SCORECARD_HISTORY);
  try {
    storage?.setItem(SCORECARD_HISTORY_KEY, JSON.stringify(history));
  } catch {
    // Storage blocked: no trend this time.
  }
  return history;
}

/** Up, down or same against the last saved session that measured this area; null if none. */
export function tierTrend(history: readonly ScorecardEntry[], domain: ScorecardDomain, current: Tier): 'up' | 'down' | 'same' | null {
  for (let i = history.length - 1; i >= 0; i--) {
    if (!(domain in history[i].tiers)) continue;
    const before = rank(history[i].tiers[domain]);
    const now = rank(current);
    return now > before ? 'up' : now < before ? 'down' : 'same';
  }
  return null;
}
