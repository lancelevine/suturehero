/**
 * Core scorecard (Lance, 2026-12-01): groups the existing metrics into five areas without changing
 * them. Each area shows its worst finding first and a bronze/silver/gold tier from the share of its
 * findings that are fine. Tier cut-offs are practice targets in this sim, not validated standards.
 */
export const SCORECARD_DOMAINS = {
  'Bite placement': ['biteConsistency', 'biteDepth', 'biteShape', 'deadSpace', 'siteTargets', 'planVsActual', 'stitchOrder', 'stitchDensity'],
  'Knot quality': ['stitchOutcome', 'airKnot', 'unevenPull', 'knotPlacement', 'pullDirection', 'wrapPlacement', 'tailLength'],
  'Tissue handling': ['crushScore', 'edgePresentation', 'rotationScore', 'sawingPulls', 'threadDrag', 'threadCatch', 'threadTangle', 'cutThrough', 'driverGrip', 'threadCrimp'],
  'Closure result': ['gapScan', 'stepOff', 'edgeShear', 'healingOutlook', 'dogEar', 'limbClosure'],
  Efficiency: ['skillAnalysis', 'firstPassRate', 'needleHandling', 'tipCollisions', 'knotTimer'],
} as const;

export type ScorecardDomain = keyof typeof SCORECARD_DOMAINS;

/** How a metric's latest reading came out. */
export type FindingLevel = 'good' | 'fair' | 'poor';

export interface Finding {
  /** Metric module name, as listed in SCORECARD_DOMAINS. */
  metric: string;
  level: FindingLevel;
  text: string;
}

/** Share of an area's findings that must be good for each tier: [gold, silver, bronze]. */
export const SCORECARD_TIER_SHARES: [number, number, number] = [0.9, 0.7, 0.5];

const SEVERITY: Record<FindingLevel, number> = { poor: 0, fair: 1, good: 2 };

export interface DomainCard {
  domain: ScorecardDomain;
  findings: Finding[];
  worst: Finding | null;
  tier: 'gold' | 'silver' | 'bronze' | null;
}

export function domainOf(metric: string): ScorecardDomain | null {
  for (const [domain, metrics] of Object.entries(SCORECARD_DOMAINS)) {
    if ((metrics as readonly string[]).includes(metric)) return domain as ScorecardDomain;
  }
  return null;
}

/** Builds the five area cards from the current findings. Findings for unknown metrics are ignored. */
export function buildScorecard(findings: readonly Finding[]): DomainCard[] {
  return (Object.keys(SCORECARD_DOMAINS) as ScorecardDomain[]).map((domain) => {
    const own = findings.filter((f) => domainOf(f.metric) === domain).sort((a, b) => SEVERITY[a.level] - SEVERITY[b.level]);
    if (!own.length) return { domain, findings: own, worst: null, tier: null };
    const goodShare = own.filter((f) => f.level === 'good').length / own.length;
    const [gold, silver, bronze] = SCORECARD_TIER_SHARES;
    const tier = goodShare >= gold ? 'gold' : goodShare >= silver ? 'silver' : goodShare >= bronze ? 'bronze' : null;
    return { domain, findings: own, worst: own[0].level === 'good' ? null : own[0], tier };
  });
}
