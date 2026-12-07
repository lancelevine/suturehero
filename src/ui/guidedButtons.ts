import { setDisabled, setText } from './setText';

export interface GuidedButtonState {
  sandbox: boolean;
  preparingEdge: boolean;
  positioningSkin: boolean;
  /** The needle is passing and the opposite edge must be held next. */
  oppositeEdgeNext: boolean;
  canBeginPass: boolean;
  canPositionForceps: boolean;
}

/** Labels of the guided pass and forceps buttons for the current step. */
export function guidedButtonLabels(state: GuidedButtonState) {
  const beginPass = state.sandbox ? 'Start guided exercise' : state.preparingEdge ? 'Begin needle pass' : 'Start guided pass';
  const positionForceps = state.oppositeEdgeNext ? 'Position forceps at opposite edge' : state.positioningSkin ? 'Position forceps at skin edge' : 'Position forceps';
  return { beginPass, positionForceps };
}

/** "Begin pass" and "Position forceps" buttons (moved out of main.ts's animation loop unchanged, 2026-12-07). */
export function updateGuidedButtons(find: (selector: string) => Element | null, state: GuidedButtonState) {
  const labels = guidedButtonLabels(state);
  const beginPass = find('#begin-pass') as HTMLButtonElement | null;
  const positionForceps = find('#position-forceps') as HTMLButtonElement | null;
  setDisabled(beginPass, !state.canBeginPass);
  setText(beginPass, labels.beginPass);
  setText(positionForceps, labels.positionForceps);
  setDisabled(positionForceps, !state.canPositionForceps);
}
