/**
 * "View tools" button (Lance 2026-12-07): the scene's view buttons (reset view, demo, vessel turns, …) fold away
 * behind this one button (CSS in ui/workspace.css). First only in a medium-width scene, where they covered the
 * microsurgery vessel; since 0.494 at every width, as its own overlay separate from Hide UI (Lance: "bring the tools
 * overlay out separate from the hide UI overlay"). Whether they are open is remembered; with no saved choice they
 * start closed, or open for automated checks (navigator.webdriver) so those can keep clicking them.
 */
export const VIEW_TOOLS_STORAGE_KEY = 'suturehero.viewToolsOpen.v1';

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function mountViewToolsToggle(viewTools: HTMLElement, host: HTMLElement, storage: StorageLike | null, automated = typeof navigator !== 'undefined' && Boolean(navigator.webdriver)): HTMLButtonElement {
  const doc = viewTools.ownerDocument;
  const button = doc.createElement('button');
  button.type = 'button';
  button.className = 'view-tools-toggle';
  button.setAttribute('aria-controls', viewTools.id || (viewTools.id = 'workspace-view-tools'));
  let open = false;
  try {
    const saved = storage?.getItem(VIEW_TOOLS_STORAGE_KEY) ?? null;
    open = saved === null ? automated : saved === '1';
  } catch { open = automated; }
  const show = () => {
    viewTools.classList.toggle('open', open);
    button.textContent = open ? 'View tools ▾' : 'View tools ▸';
    button.setAttribute('aria-expanded', String(open));
    button.title = open ? 'Hide the view buttons' : 'Show the view buttons (reset view, demo, replay, …)';
  };
  button.addEventListener('click', () => {
    open = !open;
    try { storage?.setItem(VIEW_TOOLS_STORAGE_KEY, open ? '1' : '0'); } catch { /* storage unavailable: not remembered */ }
    show();
  });
  show();
  host.append(button);
  return button;
}
