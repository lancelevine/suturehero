/**
 * Metric definitions document (2026-11-30, work order step 6): docs/METRICS.md is generated from the scoring
 * modules themselves — each module's header comment and its exported numeric tuning values — so it cannot drift
 * from the code. Regenerate with `node scripts/metric-definitions.mjs`; metricDefinitions.test.ts fails when the
 * document is out of date.
 */
export interface ModuleSource { path: string; source: string }
export interface MetricEntry { name: string; path: string; description: string; constants: Array<{ name: string; value: string }> }

/** Folders whose modules score or grade practice. */
export const METRIC_FOLDERS = ['src/gameplay', 'src/gameplay/drills'];
/** Modules that are infrastructure, not metrics. */
export const NOT_METRICS = new Set(['PracticeSession', 'StitchCourse', 'FreeKnotPractice', 'replayBuffer', 'modeCards', 'scoreHistory', 'curriculum', 'caseScenarios', 'closureGallery', 'warmupLog', 'needleRest', 'ghostTrack', 'sessionRecord', 'personalBest', 'dailyChallenge']);

export function headerComment(source: string): string {
  const match = /\/\*\*([\s\S]*?)\*\//.exec(source);
  if (!match) return '';
  return match[1].split('\n').map((line) => line.replace(/^\s*\*\s?/, '').trim()).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
}

export function exportedNumbers(source: string): Array<{ name: string; value: string }> {
  const out: Array<{ name: string; value: string }> = [];
  const pattern = /export const ([A-Z][A-Z0-9_]+)\s*(?::\s*[^=]+)?=\s*(-?[\d.]+(?:e-?\d+)?|\{[^}]*\})\s*;/g;
  for (const m of source.matchAll(pattern)) out.push({ name: m[1], value: m[2].replace(/\s+/g, ' ') });
  return out;
}

export function metricEntries(modules: readonly ModuleSource[]): MetricEntry[] {
  return modules
    .map(({ path, source }) => ({ name: path.split('/').pop()!.replace(/\.ts$/, ''), path, description: headerComment(source), constants: exportedNumbers(source) }))
    .filter((entry) => !NOT_METRICS.has(entry.name))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function renderMetricsDocument(entries: readonly MetricEntry[]): string {
  const lines = [
    '# SutureHero metric definitions',
    '',
    'Generated from the scoring modules by `node scripts/metric-definitions.mjs`; do not edit by hand',
    '(`src/docs/metricDefinitions.test.ts` fails when this file is out of date).',
    '',
    '**Validation status:** every threshold and score below is an illustrative teaching value set in the',
    'simulator, not a validated benchmark, unless a line says otherwise. Distances are approximate',
    'millimetres in the simulator (27 mm per scene unit for skin; ~2.5 mm per unit under the microscope).',
    'Never treat these numbers as clinical assessments.',
    '',
    `${entries.length} metrics.`,
    '',
  ];
  for (const entry of entries) {
    lines.push(`## ${entry.name}`, '', `Source: \`${entry.path}\``, '', entry.description || '(no description)', '');
    if (entry.constants.length) {
      lines.push('Tuning values (illustrative):', '');
      for (const c of entry.constants) lines.push(`- \`${c.name}\` = ${c.value}`);
      lines.push('');
    }
  }
  return lines.join('\n');
}
