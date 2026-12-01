/**
 * Shared pieces of the results exports (2026-11-26): the trainee name or ID (one saved value,
 * kept in step across every field that shows it) and downloading a text file.
 */
import { browserStudy, datesOnly, exportIdentity, readStudy, setStudy, type StudySettings } from './studyMode';

export const TRAINEE_STORAGE_KEY = 'suturehero.trainee.v1';

const TRAINEE_CHANGED_EVENT = 'suturehero:trainee-changed';
const STUDY_CHANGED_EVENT = 'suturehero:study-changed';

type StorageLike = Pick<Storage, 'getItem' | 'setItem'> | null;

export function readTrainee(storage: StorageLike): string {
  try {
    return storage?.getItem(TRAINEE_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

/** Show the saved trainee in `input`, save edits, and follow edits made in other fields. */
export function bindTraineeInput(input: HTMLInputElement, storage: StorageLike) {
  input.value = readTrainee(storage);
  input.addEventListener('change', () => {
    const value = input.value.trim();
    try {
      storage?.setItem(TRAINEE_STORAGE_KEY, value);
    } catch {
      // Storage blocked: the name still goes into exports from this page.
    }
    window.dispatchEvent(new CustomEvent(TRAINEE_CHANGED_EVENT, { detail: value }));
  });
  window.addEventListener(TRAINEE_CHANGED_EVENT, (event) => {
    const value = (event as CustomEvent<string>).detail;
    if (!study?.enabled && input.value.trim() !== value) input.value = value;
  });
  // Study mode (studyMode.ts): a checkbox after the field; while on, exports use the participant code.
  let study = readStudy(storage);
  const label = document.createElement('label');
  label.className = 'study-mode-toggle';
  label.title = 'Exports show a random participant code instead of the name';
  const box = document.createElement('input');
  box.type = 'checkbox';
  label.append(box, ' Study mode (anonymous code)');
  input.after(label);
  const show = () => {
    box.checked = Boolean(study?.enabled);
    input.disabled = box.checked;
    input.value = box.checked ? study!.code : readTrainee(storage);
  };
  box.addEventListener('change', () => {
    study = setStudy(storage, box.checked);
    show();
    window.dispatchEvent(new CustomEvent(STUDY_CHANGED_EVENT, { detail: study }));
  });
  window.addEventListener(STUDY_CHANGED_EVENT, (event) => {
    study = (event as CustomEvent<StudySettings>).detail;
    show();
  });
  show();
  return () => exportIdentity(input.value.trim(), study);
}

/** File name for an export: suturehero-<kind>[-<trainee>]-<timestamp>.<extension>. */
export function exportFileName(kind: string, trainee: string, extension: string, at = new Date()) {
  // Study mode: the file name carries the date only (no time of day).
  const stamp = browserStudy()?.enabled ? at.toISOString().slice(0, 10) : at.toISOString().replace(/[:.]/g, '-');
  return `suturehero-${kind}${trainee ? '-' + trainee.replace(/[^\w-]+/g, '_') : ''}-${stamp}.${extension}`;
}

export function downloadText(text: string, type: string, name: string) {
  const link = document.createElement('a');
  // Study mode: times of day are removed from the exported text, dates kept.
  const content = browserStudy()?.enabled ? datesOnly(text) : text;
  link.href = URL.createObjectURL(new Blob([content], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
