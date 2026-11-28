/** The practice instruction line's extra notes (2026-11-28). Features register a note function
 * instead of being chained inside main.ts. Every note function is called every frame (several also
 * do their per-frame update when called); the non-empty texts are joined in registration order. */
export type NoteTier = 'warning' | 'coach' | 'detail';
/** Coaching notes shown on the instruction line at once (warnings are always shown). */
export const MAX_COACH_NOTES = 3;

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
  /**
   * What the instruction line shows: every warning first, then up to `maxCoach` coaching notes; the
   * rest (details and extra coaching) go to `more`, shown elsewhere so the line stays readable.
   */
  compose(maxCoach = MAX_COACH_NOTES) {
    const notes = this.collect();
    const warnings = notes.filter((n) => n.tier === 'warning');
    const coach = notes.filter((n) => n.tier === 'coach');
    const shown = [...warnings, ...coach.slice(0, maxCoach)];
    const more = [...coach.slice(maxCoach), ...notes.filter((n) => n.tier === 'detail')];
    return { line: shown.map((n) => n.text + ' · ').join(''), more: more.map((n) => n.text) };
  }
}
