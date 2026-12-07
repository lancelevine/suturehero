import { freeKnotStateText } from './practiceMessages';
import { setData, setHidden, setText } from './setText';

/** The parts of the free-tying session the knot-state line reads. */
export interface FreeKnotStateSource {
  active: boolean;
  handlingHint: string;
  retainedThrow: { phase: string };
  knotAtTissue: boolean;
  sequence?: { throws: readonly unknown[]; label: string } | null;
  passage: { hasOpening: boolean };
}

/**
 * Free-tying knot-state line (moved out of main.ts's animation loop unchanged, 2026-12-07): hidden unless
 * free tying; shows the throw phase and handling hint, and marks a seated throw away from the tissue as tightened.
 */
export function updateKnotStateDisplay(knotState: HTMLElement | null, free: FreeKnotStateSource) {
  setHidden(knotState, !free.active);
  if (!free.active) return;
  const state = free.retainedThrow.phase;
  setText(knotState, freeKnotStateText({ phase: state, knotAtTissue: free.knotAtTissue, throws: free.sequence?.throws.length, label: free.sequence?.label, hasOpening: free.passage.hasOpening, handlingHint: free.handlingHint }));
  setData(knotState, 'phase', state === 'seated' && !free.knotAtTissue ? 'tightened' : state);
}
