import { markStitchSteps } from './practicePanels';
import { setData } from './setText';

/** What the stitch stage display reads from the session's stitch assessment. */
export interface StitchStageSource {
  stage: string;
  feedback: readonly string[];
  complete: boolean;
  labFinished: boolean;
}

/**
 * Stitch stage, quality line and step list (moved out of main.ts's animation loop unchanged, 2026-12-07).
 * The step list is static page markup, so it is re-marked only when the step changes.
 */
export function createStitchStageDisplay(stepElements: HTMLElement[]) {
  let markedStep = -1;
  return (find: (selector: string) => Element | null, assessment: StitchStageSource, extraFeedback: readonly string[] = []) => {
    const currentStep = Number(assessment.stage.match(/^(\d)/)?.[1] ?? 0);
    if (currentStep !== markedStep) {
      markedStep = currentStep;
      markStitchSteps(stepElements, currentStep);
    }
    for (const [selector, text] of [['#stitch-stage', assessment.stage], ['#stitch-quality', [...assessment.feedback, ...extraFeedback].join(' · ')]] as const) {
      const element = find(selector);
      if (element && element.textContent !== text) element.textContent = text;
    }
    setData(find('#stitch-stage') as HTMLElement | null, 'complete', String(assessment.complete || assessment.labFinished));
  };
}
