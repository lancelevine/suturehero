import { describe, expect, it } from 'vitest';
import { exportedNumbers, headerComment, metricEntries, renderMetricsDocument } from './metricDefinitions';

const modules = (import.meta as ImportMeta & { glob: (patterns: string[], options: object) => Record<string, string> }).glob(['../gameplay/*.ts', '../gameplay/drills/*.ts'], { query: '?raw', import: 'default', eager: true });
import metricsDocument from '../../docs/METRICS.md?raw';

describe('metric definitions', () => {
  it('reads the header comment and exported numeric tuning values', () => {
    const source = '/** Bite depth gauge.\n * In mm. */\nexport const MAX_MM = 2.5;\nexport const LIMITS = { a: 1, b: 2 };\nconst hidden = 3;';
    expect(headerComment(source)).toBe('Bite depth gauge. In mm.');
    expect(exportedNumbers(source)).toEqual([{ name: 'MAX_MM', value: '2.5' }, { name: 'LIMITS', value: '{ a: 1, b: 2 }' }]);
  });

  it('docs/METRICS.md matches the code (run node scripts/metric-definitions.mjs to regenerate)', () => {
    const entries = metricEntries(Object.entries(modules).filter(([path]) => !path.endsWith('.test.ts')).map(([path, source]) => ({ path: path.replace('../', 'src/'), source })));
    const expected = renderMetricsDocument(entries);
    const at = [...expected].findIndex((ch, i) => ch !== metricsDocument[i]);
    expect(at === -1 && expected.length === metricsDocument.length ? 'same' : `differs at ${at}: ${JSON.stringify(expected.slice(Math.max(0, at - 60), at + 60))} vs ${JSON.stringify(metricsDocument.slice(Math.max(0, at - 60), at + 60))}`).toBe('same');
  });
});
