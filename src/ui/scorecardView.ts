import type { DomainCard } from '../gameplay/scorecard';
import { tierTrend, type ScorecardEntry } from '../gameplay/scorecardHistory';

const TREND_MARK = { up: ' ↑', down: ' ↓', same: ' =' } as const;

/** Renders the five-area scorecard (src/gameplay/scorecard.ts): one row per area with its tier and
 * worst finding (2026-12-01). Areas with no measured findings yet show a dash. */
const TIER_LABEL = { gold: 'Gold', silver: 'Silver', bronze: 'Bronze' } as const;

/** `history`: saved sessions, to mark each measured area up/down/same since the last one. */
export function renderScorecard(host: HTMLElement, cards: readonly DomainCard[], history: readonly ScorecardEntry[] = []) {
  host.replaceChildren(
    ...cards.map((card) => {
      const row = document.createElement('li');
      row.dataset.domain = card.domain;
      row.dataset.tier = card.tier ?? (card.findings.length ? 'none' : 'pending');
      const name = document.createElement('strong');
      name.textContent = card.domain;
      const tier = document.createElement('span');
      tier.className = 'scorecard-tier';
      tier.textContent = card.tier ? TIER_LABEL[card.tier] : card.findings.length ? 'Keep practising' : '–';
      const trend = card.findings.length ? tierTrend(history, card.domain, card.tier) : null;
      if (trend) {
        tier.textContent += TREND_MARK[trend];
        tier.title = `${trend === 'same' ? 'Same as' : trend === 'up' ? 'Up from' : 'Down from'} your last saved session`;
      }
      const detail = document.createElement('span');
      detail.className = 'scorecard-detail';
      detail.textContent = !card.findings.length ? 'not measured yet' : card.worst ? card.worst.text : 'no problems found';
      row.append(name, ' ', tier, ' · ', detail);
      return row;
    }),
  );
}
