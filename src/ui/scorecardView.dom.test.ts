// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { buildScorecard } from '../gameplay/scorecard';
import { renderScorecard } from './scorecardView';

it('shows one row per area with the tier and the worst finding', () => {
  const host = document.createElement('ul');
  renderScorecard(host, buildScorecard([
    { metric: 'biteDepth', level: 'poor', text: 'Bite depth: 1/3 in dermis' },
    { metric: 'gapScan', level: 'good', text: 'no gaps' },
  ]));
  const rows = Array.from(host.querySelectorAll('li'));
  expect(rows).toHaveLength(5);
  expect(rows[0].textContent).toContain('Bite depth: 1/3 in dermis');
  expect(rows[0].dataset.tier).toBe('none');
  expect(host.querySelector('[data-domain="Closure result"]')!.textContent).toContain('Gold');
  expect(host.querySelector('[data-domain="Efficiency"]')!.textContent).toContain('not measured yet');
});
