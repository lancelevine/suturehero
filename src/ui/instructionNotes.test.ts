import { describe, expect, it } from 'vitest';
import { cleanNote, InstructionNotes } from './instructionNotes';

describe('instruction notes', () => {
  it('calls every note, keeps order and skips empty ones', () => {
    let calls = 0;
    const board = new InstructionNotes()
      .register('a', 'coach', () => 'First · ')
      .register('b', 'detail', () => { calls++; return ''; })
      .register('c', 'warning', () => 'Third');
    expect(board.line()).toBe('First · Third · ');
    expect(calls).toBe(1);
    expect(cleanNote('x · ')).toBe('x');
  });
});
