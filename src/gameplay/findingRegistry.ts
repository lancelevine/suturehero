import type { Finding } from './scorecard';

/**
 * Scorecard findings from checks that live in main.ts (2026-12-01): each check registers a function
 * that returns its current finding (or null), and the Sandbox scorecard collects them. Keeps the
 * metric state where it is instead of threading it through the panel's source interface.
 */
export class FindingRegistry {
  private readonly sources: Array<() => Finding | null> = [];

  register(source: () => Finding | null) {
    this.sources.push(source);
    return this;
  }

  collect(): Finding[] {
    return this.sources.map((source) => source()).filter((finding): finding is Finding => finding !== null);
  }
}

/** The page's registry (one practice page per window). */
export const pageFindings = new FindingRegistry();
