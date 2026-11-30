import { personalBest, type ScoreRecord } from './drills/scoreHistory';
import { caseUrl, nextCase } from './caseScenarios';

/** Cards for the mode picker (2026-11-30, work order step 2): every way to practise, with the drill bests. */
export interface ModeCard {
  id: string;
  title: string;
  blurb: string;
  href: string;
  group: 'Practice' | 'Drills' | 'Challenges';
  /** Score key for drills with saved results. */
  drill?: string;
}

export const MODE_CARDS: readonly ModeCard[] = [
  { id: 'sandbox', group: 'Practice', title: 'Sandbox', blurb: 'Free passes and knots on skin, anything goes', href: '?environment=skin' },
  { id: 'guided', group: 'Practice', title: 'Guided closure', blurb: 'Simple interrupted closure on the forearm, step by step', href: '?environment=skin&site=forearm' },
  { id: 'micro', group: 'Practice', title: 'Microsurgery', blurb: 'Artery anastomosis under the microscope', href: '?environment=microsurgery&target=artery' },
  { id: 'targeting', group: 'Drills', title: 'Needle targeting', blurb: 'Hit the marked entry and exit points, streaks count', href: '?environment=skin&exercise=targeting', drill: 'targeting' },
  { id: 'knots', group: 'Drills', title: 'Knot speed round', blurb: 'Three secure square knots: quality first, then time', href: '?environment=skin&exercise=knots', drill: 'knots' },
  { id: 'daily', group: 'Challenges', title: 'Daily challenge', blurb: 'Same site and stitch count for everyone today', href: '?environment=skin&exercise=daily' },
  { id: 'case', group: 'Challenges', title: 'Case scenario', blurb: 'A patient story sets the site and the goal', href: '' },
  { id: 'exam', group: 'Challenges', title: 'Exam', blurb: '10 minutes, no hints, OSATS-style result', href: '?environment=skin&exercise=exam' },
];

export interface ModeCardView extends ModeCard {
  best?: { score: number; stars: number };
}

export function modeCardViews(scores: readonly ScoreRecord[], profile: string, base: string, random: () => number = Math.random): ModeCardView[] {
  return MODE_CARDS.map((card) => {
    // A case card picks a case the way the Case button does.
    const href = card.id === 'case' ? caseUrl(nextCase(null, random), base) : new URL(card.href, base).toString();
    const best = card.drill ? personalBest(scores, card.drill, profile) : undefined;
    return { ...card, href, best: best ? { score: best.score, stars: best.stars } : undefined };
  });
}
