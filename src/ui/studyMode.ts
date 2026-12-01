/**
 * Study mode (roadmap step 10; Lance approved 2026-12-01): exports carry a random participant code
 * instead of the trainee's name. The code is random, not derived from the name, so it cannot be
 * traced back to the person from the export; only this browser knows which code it uses.
 */
export const STUDY_STORAGE_KEY = 'suturehero.study.v1';
/** Code characters without look-alikes (no 0/O, 1/I/L). */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;

type StorageLike = Pick<Storage, 'getItem' | 'setItem'> | null;

export interface StudySettings {
  enabled: boolean;
  code: string;
}

export function newParticipantCode(random: (n: number) => Uint32Array = (n) => crypto.getRandomValues(new Uint32Array(n))) {
  return 'P-' + Array.from(random(CODE_LENGTH), (v) => CODE_ALPHABET[v % CODE_ALPHABET.length]).join('');
}

export function readStudy(storage: StorageLike): StudySettings | null {
  try {
    const parsed = JSON.parse(storage?.getItem(STUDY_STORAGE_KEY) ?? 'null');
    return parsed && typeof parsed.code === 'string' ? { enabled: Boolean(parsed.enabled), code: parsed.code } : null;
  } catch {
    return null;
  }
}

/** Turns study mode on or off; the participant code is made once and kept. */
export function setStudy(storage: StorageLike, enabled: boolean): StudySettings {
  const settings = { enabled, code: readStudy(storage)?.code ?? newParticipantCode() };
  try {
    storage?.setItem(STUDY_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage blocked: study mode lasts for this page only.
  }
  return settings;
}

/** The name or code to write into exports. */
export function exportIdentity(trainee: string, study: StudySettings | null) {
  return study?.enabled ? study.code : trainee;
}
