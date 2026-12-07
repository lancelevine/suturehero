export interface GuideVisibilityState {
  sandbox: boolean;
  guidedKnot: boolean;
  freeKnot: boolean;
  edgeHeld: boolean;
  positioningSkin: boolean;
  preparingEdge: boolean;
  passPhase: string;
}

/**
 * When the guided-stitch guides show (moved out of main.ts's animation loop unchanged, 2026-12-07). The grasp
 * guide (where to grip the needle) shows outside knots, skin handling and the Sandbox; the placement guide (where
 * to enter) only before a guided pass starts or after one is interrupted, with no edge held or being prepared.
 */
export function guideVisibility(state: GuideVisibilityState) {
  const tying = state.guidedKnot || state.freeKnot;
  return {
    grasp: !tying && !state.edgeHeld && !state.positioningSkin && !state.sandbox,
    placement: !state.sandbox && !state.edgeHeld && !state.preparingEdge && !tying && (state.passPhase === 'idle' || state.passPhase === 'interrupted'),
  };
}

/**
 * The needle-pass guide's visibility after its own update (`shownByPass`): forced on while bites are being
 * planned, and off in the Sandbox, while tying, or when the trainee has turned the needle guide off.
 */
export function passGuideVisible(shownByPass: boolean, state: { canPlanBites: boolean; sandbox: boolean; needleGuideOn: boolean; tying: boolean }) {
  if (state.sandbox || !state.needleGuideOn || state.tying) return false;
  return shownByPass || state.canPlanBites;
}
