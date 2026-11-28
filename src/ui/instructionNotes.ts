/** The practice instruction line's extra notes (2026-11-28). Features register a note function
 * instead of being chained inside main.ts. Every note function is called every frame (several also
 * do their per-frame update when called); the non-empty texts are joined in registration order. */
export type NoteTier = 'warning' | 'coach' | 'detail';

export interface Note { name: string; tier: NoteTier; text: () => string }

/** Strips the trailing separator older notes add, so the board controls joining. */
export function cleanNote(text: string) {
  return text.replace(/\s*·\s*$/, '').trim();
}

export class InstructionNotes {
  private readonly notes: Note[] = [];
  register(name: string, tier: NoteTier, text: () => string) {
    this.notes.push({ name, tier, text });
    return this;
  }
  /** Calls every note (for their side effects) and returns the non-empty texts in order. */
  collect(): Array<{ name: string; tier: NoteTier; text: string }> {
    const out: Array<{ name: string; tier: NoteTier; text: string }> = [];
    for (const note of this.notes) {
      const text = cleanNote(note.text());
      if (text) out.push({ name: note.name, tier: note.tier, text });
    }
    return out;
  }
  /** All current notes joined, each followed by the separator (the shape the old chain produced). */
  line() {
    return this.collect().map((n) => n.text + ' · ').join('');
  }
}
