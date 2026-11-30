import type { GameSummary } from '../gameplay/drills/gameScore';
import './modePicker.css';

/** End-of-drill results panel (2026-11-30, work order step 2): stars, score, streak, best and rank, Try again / Modes. */
export interface DrillResultInfo {
  title: string;
  summary: GameSummary;
  seconds: number;
  profile: string;
  newBest: boolean;
  best: number;
  rank: number;
  of: number;
}

export function resultRows(info: DrillResultInfo): Array<[string, string]> {
  const { summary } = info;
  return [
    ['Result', summary.failed ? 'Failed: the meter ran out' : `${'★'.repeat(summary.stars)}${'☆'.repeat(3 - summary.stars)}`],
    ['Score', `${summary.score}${info.newBest ? ' · new personal best!' : ` · best ${info.best}`}`],
    ['Accuracy', `${Math.round(summary.accuracy)} / 100`],
    ['Longest streak', String(summary.longestStreak)],
    ['Time', `${Math.round(info.seconds)} s`],
    ['Rank', info.rank ? `${info.rank} of ${info.of} on this device (${info.profile})` : info.profile],
  ];
}

export function showDrillResult(info: DrillResultInfo, doc: Document = document) {
  doc.querySelector('dialog.drill-result')?.remove();
  const dialog = doc.createElement('dialog');
  dialog.className = 'mode-picker drill-result';
  const heading = doc.createElement('h2');
  heading.textContent = `${info.title} ${info.summary.failed ? 'failed' : 'complete'}`;
  const list = doc.createElement('dl');
  list.className = 'drill-result-rows';
  for (const [label, value] of resultRows(info)) {
    const term = doc.createElement('dt');
    term.textContent = label;
    const detail = doc.createElement('dd');
    detail.textContent = value;
    list.append(term, detail);
  }
  const actions = doc.createElement('div');
  actions.className = 'drill-result-actions';
  const again = doc.createElement('button');
  again.textContent = 'Try again';
  again.addEventListener('click', () => location.reload());
  const modes = doc.createElement('button');
  modes.textContent = 'Modes';
  modes.addEventListener('click', () => { dialog.close(); doc.querySelector<HTMLButtonElement>('#mode-picker')?.click(); });
  const close = doc.createElement('button');
  close.textContent = 'Close';
  close.addEventListener('click', () => dialog.close());
  actions.append(again, modes, close);
  dialog.append(heading, list, actions);
  doc.body.append(dialog);
  dialog.showModal();
  return dialog;
}
