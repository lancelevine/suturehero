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

  it('shows warnings first and a few coaching notes, moving details elsewhere', () => {
    const board = new InstructionNotes()
      .register('d', 'detail', () => 'Detail')
      .register('c1', 'coach', () => 'C1').register('c2', 'coach', () => 'C2')
      .register('w', 'warning', () => 'Warn');
    const { line, more } = board.compose(1);
    expect(line).toBe('Warn · C1 · ');
    expect(more).toEqual(['C2', 'Detail']);
  });
});
