import { describeKnotPlacement, type KnotSide } from '../gameplay/knotPlacement';
import type { PracticeSession } from '../gameplay/PracticeSession';
import { describeSpacing, summarizeSandbox } from '../gameplay/sandboxSummary';
import { describeStepOffs } from '../gameplay/stepOff';
import { DEFAULT_BITE_WIDTH } from '../tissue/BitePlan';
import { updateCourseButtons } from './practicePanels';
import { setAttr, setDisabled, setHidden } from './setText';

export interface CoursePanelDeps {
  getSession: () => PracticeSession;
  /** Knot side per finished stitch (main.ts), for the placement review. */
  knotSides: readonly KnotSide[];
  /** CompletedStitchesView: follows the course's stitch count and site. */
  completedView: { update(completed: number, siteZ: number): void };
  courseStatus: Element;
  courseReview: HTMLOListElement;
  frameQuery: <E extends Element = Element>(selector: string) => E | null;
}

/** Writes a plan text only when it changed. */
export const setPlanText = (selector: string, text: string) => {
  const element = document.querySelector(selector)!;
  if (element.textContent !== text) element.textContent = text;
};

/**
 * The stitch plan and course panel (moved out of main.ts's animation loop unchanged, 2026-12-05,
 * work order item 5): bite-width and stitch-position inputs, plan status, spacing review, course
 * buttons, status and per-stitch review list. `update()` runs once per frame.
 */
export function mountCoursePanel(deps: CoursePanelDeps) {
  const { getSession, knotSides, frameQuery, courseStatus, courseReview } = deps;
  const rightBite = document.querySelector('#right-bite') as HTMLInputElement;
  const leftBite = document.querySelector('#left-bite') as HTMLInputElement;
  const stitchPosition = document.querySelector('#stitch-position') as HTMLInputElement;
  const changeBites = () => getSession().setBiteWidths(Number(rightBite.value) / 100, Number(leftBite.value) / 100);
  rightBite.addEventListener('input', changeBites);
  leftBite.addEventListener('input', changeBites);
  stitchPosition.addEventListener('input', () => getSession().setStitchPosition(Number(stitchPosition.value) / 100));
  let courseRevision = -1;

  const update = () => {
    const session = getSession();
    const course = session.course;
    setHidden(frameQuery('.bite-planning') as HTMLElement, session.environment.id !== 'skin');
    setDisabled(frameQuery('#bite-controls') as HTMLFieldSetElement, !session.canPlanBites);
    for (const [input, output, value] of [
      [rightBite, '#right-bite-value', session.pass.entry.x / DEFAULT_BITE_WIDTH],
      [leftBite, '#left-bite-value', -session.pass.exit.x / DEFAULT_BITE_WIDTH],
    ] as const) {
      const percent = String(Math.round(value * 100));
      if (input.value !== percent) input.value = percent;
      setPlanText(output, `${percent}%`);
    }
    setAttr(stitchPosition, 'min', String(Math.ceil(course.positionLimits.min * 100 - 1e-7)));
    setAttr(stitchPosition, 'max', String(Math.floor(course.positionLimits.max * 100 + 1e-7)));
    const site = String(Math.round(course.siteZ * 100));
    if (stitchPosition.value !== site) stitchPosition.value = site;
    setPlanText('#stitch-position-value', course.siteZ.toFixed(2));
    setPlanText('#bite-plan-status', !session.canPlanBites ? 'Bite plan locked for this stitch' : session.bitePlanLimited ? 'Widths adjusted to fit the needle and preserve dermal purchase.' : 'Bite widths are relative to the default bite; position uses practice units.');
    const placement = knotSides.length ? ' · ' + describeKnotPlacement(knotSides) : '';
    setPlanText(
      '#spacing-review',
      course.active
        ? `${course.spacingReview} · ${course.closureReview}${placement}${!course.finished ? ' · Sites reserve room for the remaining stitches, with a minimum 0.30 separation.' : ''}`
        : course.completed.length
          ? `Sandbox · ${describeSpacing(summarizeSandbox([], [], course.completed.map((r) => ({ siteZ: r.site.siteZ, review: r.review }))).spacingMm)} · ${describeStepOffs(course.tissueSites)}${placement}`
          : 'Start a 3-stitch session to review spacing.',
    );
    setHidden(frameQuery('.course-controls') as HTMLElement, session.environment.id !== 'skin');
    deps.completedView.update(course.completed.length, course.siteZ);
    updateCourseButtons(frameQuery, { skin: session.environment.id === 'skin', active: course.active, finished: course.finished, index: course.index, canAdvance: session.canAdvanceStitch, canFinishSandboxStitch: session.canFinishSandboxStitch, canTieFreePass: session.canTieFreePass });
    if (courseStatus.textContent !== course.status) courseStatus.textContent = course.status;
    if (courseRevision !== course.revision) {
      courseRevision = course.revision;
      courseReview.replaceChildren(
        ...course.completed.map((stitch) => {
          const item = document.createElement('li');
          item.textContent = `Stitch ${stitch.number} · ${stitch.review.join(' · ')}`;
          return item;
        }),
      );
      setHidden(courseReview, !course.completed.length);
    }
  };
  return { update };
}
