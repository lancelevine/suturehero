import { pageFindings } from '../gameplay/findingRegistry';
import { buildScorecard, type Finding } from '../gameplay/scorecard';
import { healingOutlookFinding, stepOffFinding, stitchOutcomeFinding } from '../gameplay/scorecardFindings';
import { SCENE_MM_PER_UNIT } from '../setup/sceneScale';
import { renderScorecard } from './scorecardView';

/** Scorecard for the guided course (2026-12-01): shown once the course is finished, from its
 * stitches' reviews and the page's registered checks (knot, tissue handling, efficiency). */
export interface CourseScorecardSource {
  finished(): boolean;
  stitches(): ReadonlyArray<{ review: readonly string[]; mismatch?: number }>;
}

/** How often the course card refreshes (ms). */
export const COURSE_SCORECARD_REFRESH_MS = 1000;

export function courseFindings(source: CourseScorecardSource, extra: readonly Finding[]): Finding[] {
  const stitches = source.stitches();
  const secure = stitches.filter((s) => s.review.some((line) => line.startsWith('Knot: secure'))).length;
  return [
    stitchOutcomeFinding(stitches.length, secure),
    stepOffFinding(stitches, SCENE_MM_PER_UNIT),
    healingOutlookFinding({ reviews: stitches.map((s) => s.review), spacingMm: [] }),
    ...extra,
  ].filter((finding): finding is Finding => finding !== null);
}

export function mountCourseScorecard(after: Element, source: CourseScorecardSource) {
  const list = document.createElement('ul');
  list.className = 'sandbox-scorecard course-scorecard';
  list.setAttribute('aria-label', 'Course scorecard');
  list.hidden = true;
  after.after(list);
  let shownKey = '';
  const refresh = () => {
    const finished = source.finished();
    list.hidden = !finished;
    if (!finished) return;
    // Redraw whenever any finding changes, not only the stitch count (code review 2026-12-01).
    const findings = courseFindings(source, pageFindings.collect());
    const key = JSON.stringify(findings);
    if (key === shownKey) return;
    shownKey = key;
    renderScorecard(list, buildScorecard(findings));
  };
  setInterval(refresh, COURSE_SCORECARD_REFRESH_MS);
  return list;
}
