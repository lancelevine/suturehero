/**
 * "Hide UI" dropdown for the live camera view (Lance, 2026-12-12): folds away the buttons, camera
 * pickers, status lines and camera labels so only the video and its marker overlay stay visible.
 * The choice is remembered per browser.
 */
export const LIVE_VIEW_UI_STORAGE_KEY = 'suturehero.liveViewUi.v1';
export const LIVE_VIEW_UI_HIDDEN_CLASS = 'live-ui-hidden';

export function mountLiveViewUiToggle(stage: HTMLElement, head: HTMLElement, storage: Pick<Storage, 'getItem' | 'setItem'> | null = safeStorage()): HTMLSelectElement {
  const select = document.createElement('select');
  select.id = 'live-view-ui';
  select.className = 'live-ui-toggle';
  select.setAttribute('aria-label', 'Live view controls');
  select.innerHTML = '<option value="shown">Show UI</option><option value="hidden">Hide UI</option>';
  const apply = (hidden: boolean) => {
    select.value = hidden ? 'hidden' : 'shown';
    stage.classList.toggle(LIVE_VIEW_UI_HIDDEN_CLASS, hidden);
  };
  apply(readHidden(storage));
  select.addEventListener('change', () => {
    const hidden = select.value === 'hidden';
    apply(hidden);
    try { storage?.setItem(LIVE_VIEW_UI_STORAGE_KEY, hidden ? 'hidden' : 'shown'); } catch { /* storage blocked */ }
  });
  head.append(select);
  return select;
}

function readHidden(storage: Pick<Storage, 'getItem'> | null): boolean {
  try { return storage?.getItem(LIVE_VIEW_UI_STORAGE_KEY) === 'hidden'; } catch { return false; }
}

function safeStorage(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}
