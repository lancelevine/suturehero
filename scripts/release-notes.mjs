#!/usr/bin/env node
// Release paperwork in one command (2026-12-20): bumps the build number in src/main.ts (APP_BUILD) and
// src/tracking.ts (performanceContext build), and inserts the CHANGELOG, handoff and hardware-checklist
// entries at their usual places. Each text argument is a file path or the text itself.
//
//   node scripts/release-notes.mjs --build 0.535 --title "Short title" \
//     --changelog notes/changelog.md --handoff notes/handoff.md [--checklist "- [ ] 0.535: ..."] [--dry-run]
//
// --title is used for the CHANGELOG heading ("## 0.535 — Short title") and the handoff heading
// ("### YYYY-MM-DD — Claude — 0.535 Short title"; --agent changes the name).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const option = (name) => {
  const index = args.indexOf('--' + name);
  return index >= 0 ? args[index + 1] : undefined;
};
const text = (value) => (value === undefined ? undefined : existsSync(value) ? readFileSync(value, 'utf8').trim() : value.trim());
const build = option('build');
const title = option('title');
if (!build || !/^0\.\d+$/.test(build) || !title) {
  console.error('Usage: --build 0.NNN --title "..." --changelog <text|file> --handoff <text|file> [--checklist <text|file>] [--agent Claude] [--dry-run]');
  process.exit(1);
}
const agent = option('agent') ?? 'Claude';
const date = new Date().toISOString().slice(0, 10);
const dryRun = args.includes('--dry-run');
const edits = [];
const replaceOnce = (file, pattern, replacement, what) => {
  const source = edits.find((e) => e.file === file)?.source ?? readFileSync(file, 'utf8');
  const matches = source.match(new RegExp(pattern.source, 'g'))?.length ?? 0;
  if (matches !== 1) throw new Error(`${file}: expected one ${what}, found ${matches}`);
  const next = source.replace(pattern, replacement);
  const existing = edits.find((e) => e.file === file);
  if (existing) existing.source = next;
  else edits.push({ file, source: next });
};
const insertAfter = (file, anchor, entry) => replaceOnce(file, new RegExp(anchor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), (match) => match + entry, `anchor "${anchor.trim()}"`);

replaceOnce('src/main.ts', /const APP_BUILD='0\.\d+'/, `const APP_BUILD='${build}'`, 'APP_BUILD');
replaceOnce('src/tracking.ts', /build:'0\.\d+',frameSource/, `build:'${build}',frameSource`, 'performanceContext build');
const changelog = text(option('changelog'));
if (changelog) insertAfter('CHANGELOG.md', 'commit `bde9116`.\n', `\n## ${build} — ${title}\n\n${changelog}\n`);
const handoff = text(option('handoff'));
if (handoff) insertAfter('docs/AGENT_HANDOFF.md', '## Log\n', `\n### ${date} — ${agent} — ${build} ${title}\n\n${handoff}\n`);
const checklist = text(option('checklist'));
if (checklist) insertAfter('docs/HARDWARE_TEST_CHECKLIST.md', 'builds 0.393–0.455)\n', `\n${checklist}\n`);

for (const { file, source } of edits) {
  if (dryRun) console.log(`would update ${file}`);
  else writeFileSync(file, source);
}
if (!dryRun) console.log(`Build ${build}: updated ${edits.map((e) => e.file).join(', ')}`);
