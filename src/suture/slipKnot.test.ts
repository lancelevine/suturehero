import { describe, expect, it } from 'vitest';
import { InferredKnotSequence } from './InferredKnotSequence';
import { SlipKnotConverter, slipKnotRequested } from './slipKnot';

const square = () => {
  const sequence = new InferredKnotSequence();
  sequence.seat({ wraps: 2, direction: 1, postHeld: false });
  sequence.seat({ wraps: 1, direction: -1, postHeld: false });
  return sequence;
};

describe('slip knot conversion', () => {
  it('is off unless ?slipKnot=1', () => {
    expect(slipKnotRequested('')).toBe(false);
    expect(slipKnotRequested('?slipKnot=1')).toBe(true);
  });

  it('turns a locked square knot into a sliding one on a new uneven-pull episode', () => {
    const sequence = square();
    expect(sequence.locked).toBe(true);
    const converter = new SlipKnotConverter();
    converter.update(0, sequence);
    expect(sequence.locked).toBe(true);
    converter.update(1, sequence);
    expect(sequence.locked).toBe(false);
    expect(sequence.throws[1].converted).toBe(true);
    expect(converter.conversions).toBe(1);
    // The same episode does not convert twice, and an already-converted throw stays converted.
    converter.update(1, sequence);
    expect(converter.conversions).toBe(1);
  });

  it('a later opposing throw can lock the knot again', () => {
    const sequence = square();
    new SlipKnotConverter().update(1, sequence);
    sequence.seat({ wraps: 1, direction: -1, postHeld: false });
    expect(sequence.locked).toBe(true);
  });
});
