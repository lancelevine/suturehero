import { knotActionLabel } from './practiceMessages';
import { setDisabled, setHidden, setText } from './setText';

export interface KnotControlsState {
  canKnotAction: boolean;
  label: Parameters<typeof knotActionLabel>[0];
  guidedKnot: boolean;
  freeKnot: boolean;
  positioningSkin: boolean;
}

/**
 * Knot action button, grip settings and knot notes (moved out of main.ts's animation loop unchanged, 2026-12-07):
 * grip settings hide while either knot or skin positioning is under way; each note shows with its own knot mode.
 */
export function updateKnotControls(find: (selector: string) => Element | null, state: KnotControlsState) {
  const action = find('#knot-action') as HTMLButtonElement | null;
  setDisabled(action, !state.canKnotAction);
  setText(action, knotActionLabel(state.label));
  setHidden(find('.grip-settings') as HTMLElement | null, state.guidedKnot || state.freeKnot || state.positioningSkin);
  setHidden(find('#free-note') as HTMLElement | null, !state.freeKnot);
  setHidden(find('#knot-note') as HTMLElement | null, !state.guidedKnot);
}
