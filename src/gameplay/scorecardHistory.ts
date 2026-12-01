import type { DomainCard, ScorecardDomain } from './scorecard';

/** Scorecard history (2026-12-01): each saved Sandbox session's tier per area, kept in this browser,
 * so the scorecard can show whether an area went up or down since the last saved session. */
export const SCORECARD_HISTORY_KEY = 'suturehero.scorecardHistory.v1';
/** Saved sessions kept. */
export const MAX_SCORECARD_HISTORY = 50;

type Tier = DomainCard['tier'];
export interface ScorecardEntry { at: string; tiers: Partial<Record<ScorecardDomain, Tier>>; /** Tip path per stitch (cm), when measured. */ pathPerPassCm?: number; /** First-pass rate (0–1) and skin site, when measured. */ firstPassRate?: number; site?: string }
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
export function appendScorecard(storage: StorageLike, cards: readonly DomainCard[], at = new Date(), pathPerPassCm: number | null = null, extra: { firstPassRate?: number | null; site?: string } = {}) {
  const tiers: ScorecardEntry['tiers'] = {};
  for (const card of cards) if (card.findings.length) tiers[card.domain] = card.tier;
  const entry: ScorecardEntry = {
    at: at.toISOString(),
    tiers,
    ...(pathPerPassCm === null ? {} : { pathPerPassCm }),
    ...(extra.firstPassRate == null ? {} : { firstPassRate: extra.firstPassRate }),
    ...(extra.site ? { site: extra.site } : {}),
  };
  const history = [...loadScorecardHistory(storage), entry].slice(-MAX_SCORECARD_HISTORY);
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

/** Economy-of-motion trend (roadmap, 2026-12-01): path per stitch from the first to the latest saved
 * session that measured it; '' with fewer than two. Lower is more economical. */
export function describePathTrend(history: readonly ScorecardEntry[]) {
  const values = history.map((e) => e.pathPerPassCm).filter((v): v is number => typeof v === 'number');
  if (values.length < 2) return '';
  const first = values[0];
  const last = values[values.length - 1];
  const word = last < first * 0.9 ? 'more economical' : last > first * 1.1 ? 'less economical' : 'steady';
  return `Path per stitch over ${values.length} saved sessions: ${first.toFixed(1)} → ${last.toFixed(1)} cm (${word})`;
}

/** First-pass rate per skin site (roadmap, 2026-12-01): first to latest saved session at each site. */
export function describeFirstPassBySite(history: readonly ScorecardEntry[]) {
  const sites = new Map<string, number[]>();
  for (const entry of history) {
    if (typeof entry.firstPassRate !== 'number') continue;
    const site = entry.site ?? 'standard';
    sites.set(site, [...(sites.get(site) ?? []), entry.firstPassRate]);
  }
  if (!sites.size) return '';
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  const parts = [...sites].map(([site, rates]) => (rates.length > 1 ? `${site} ${pct(rates[0])} → ${pct(rates[rates.length - 1])}` : `${site} ${pct(rates[0])}`));
  return `First-pass rate by site: ${parts.join(', ')}`;
}
