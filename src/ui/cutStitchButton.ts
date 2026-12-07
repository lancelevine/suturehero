/** What the cut-out button reads and changes. */
export interface CutStitchDeps {
  /** Removes the newest Sandbox stitch from the course; true when one was removed. */
  removeLastSandbox(): boolean;
  /** Drop the removed stitch's frozen knot and its slide entry. */
  onRemoved(): void;
  host?: Element | null;
}

/**
 * Redoing a bad stitch (roadmap; moved out of main.ts unchanged, 2026-12-07): "Cut out last stitch" removes the
 * newest Sandbox stitch; its edges spring apart again and its needle holes stay. Shown only in the Sandbox skin
 * scene, between guided courses, once a stitch is done.
 */
export function mountCutStitchButton(deps: CutStitchDeps) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'vessel-turn';
  button.textContent = 'Cut out last stitch';
  button.hidden = true;
  button.title = 'Redo a bad stitch: cut it out; the edges spring apart there and its needle holes stay';
  button.addEventListener('click', () => {
    if (deps.removeLastSandbox()) deps.onRemoved();
    button.blur();
  });
  (deps.host === undefined ? document.querySelector('.workspace-view-tools') : deps.host)?.prepend(button);
  return {
    button,
    update(state: { sandboxSkin: boolean; courseActive: boolean; completed: number }) {
      button.hidden = !state.sandboxSkin || state.courseActive || !state.completed;
    },
  };
}
