import './sceneUiToggle.css';
/**
 * "Hide UI" dropdown for the 3D practice view (Lance, 2026-12-14): hides the overlays drawn over the
 * scene (title, timer, metrics, challenge card, legend, hints, view tools); the tracking status badge stays.
 * Hidden by default; the choice is remembered per browser. Automated checks (navigator.webdriver)
 * start with the UI shown so they can keep using the overlay controls.
 */
export const SCENE_UI_STORAGE_KEY = 'suturehero.sceneUi.v1';
export const SCENE_UI_HIDDEN_CLASS = 'scene-ui-hidden';

type UiStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** Whether the overlays start hidden: a saved choice wins, else hidden unless automated. */
export function sceneUiStartsHidden(saved: string | null, automated: boolean): boolean {
  if (saved === 'hidden') return true;
  if (saved === 'shown') return false;
  return !automated;
}

export function mountSceneUiToggle(viewport: HTMLElement, storage: UiStorage | null = safeStorage(), automated = typeof navigator !== 'undefined' && Boolean(navigator.webdriver)): HTMLSelectElement {
  const select = document.createElement('select');
  select.id = 'scene-ui';
  select.className = 'scene-ui-toggle';
  select.setAttribute('aria-label', '3D view controls');
  select.innerHTML = '<option value="shown">Show UI</option><option value="hidden">Hide UI</option>';
  const apply = (hidden: boolean) => {
    select.value = hidden ? 'hidden' : 'shown';
    viewport.classList.toggle(SCENE_UI_HIDDEN_CLASS, hidden);
  };
  let saved: string | null = null;
  try { saved = storage?.getItem(SCENE_UI_STORAGE_KEY) ?? null; } catch { saved = null; }
  apply(sceneUiStartsHidden(saved, automated));
  select.addEventListener('change', () => {
    const hidden = select.value === 'hidden';
    apply(hidden);
    try { storage?.setItem(SCENE_UI_STORAGE_KEY, hidden ? 'hidden' : 'shown'); } catch { /* storage blocked */ }
  });
  viewport.append(select);
  return select;
}

function safeStorage(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}
