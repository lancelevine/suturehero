import { expect, it } from 'vitest';
import { CODE_LENGTH, exportIdentity, newParticipantCode, readStudy, setStudy } from './studyMode';

const memory = () => {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};

it('makes a random participant code without look-alike characters', () => {
  const code = newParticipantCode((n) => new Uint32Array(n).fill(0));
  expect(code).toBe('P-' + 'A'.repeat(CODE_LENGTH));
  expect(newParticipantCode()).toMatch(/^P-[A-HJ-KM-NP-Z2-9]{6}$/);
});

it('keeps one code and swaps it in for the name only while study mode is on', () => {
  const storage = memory();
  expect(readStudy(storage)).toBeNull();
  const on = setStudy(storage, true);
  expect(exportIdentity('Jane Doe', on)).toBe(on.code);
  const off = setStudy(storage, false);
  expect(off.code).toBe(on.code);
  expect(exportIdentity('Jane Doe', off)).toBe('Jane Doe');
});
