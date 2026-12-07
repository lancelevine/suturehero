/**
 * "View tools" button for a medium-width scene (Lance 2026-12-07): the scene's view buttons (reset view, demo,
 * vessel turns, …) covered the microsurgery vessel, so below 760 px of scene width they fold away behind this one
 * button (CSS in ui/workspace.css; wider scenes show them as before). Whether they are open is remembered.
 */
export const VIEW_TOOLS_STORAGE_KEY = 'suturehero.viewToolsOpen.v1';

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function mountViewToolsToggle(viewTools: HTMLElement, host: HTMLElement, storage: StorageLike | null): HTMLButtonElement {
  const doc = viewTools.ownerDocument;
  const button = doc.createElement('button');
  button.type = 'button';
  button.className = 'view-tools-toggle';
  button.setAttribute('aria-controls', viewTools.id || (viewTools.id = 'workspace-view-tools'));
  let open = false;
  try { open = storage?.getItem(VIEW_TOOLS_STORAGE_KEY) === '1'; } catch { open = false; }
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
