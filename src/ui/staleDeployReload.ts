/**
 * Reload once when the page is a mix of two deploys (Lance, 2026-12-13): a page opened during a GitHub
 * Pages deploy can reference style or code files the next deploy has replaced, leaving it unstyled or
 * without marker detection. Signs: the theme's CSS variable is missing after load, or Vite reports a
 * failed dynamic import (`vite:preloadError`). At most one automatic reload per RELOAD_COOLDOWN_MS.
 */
export const STALE_RELOAD_KEY = 'suturehero.staleReload.v1';
/** Minimum time between automatic reloads (ms), so a genuinely broken deploy cannot loop. */
export const RELOAD_COOLDOWN_MS = 60_000;
/** A variable defined in src/ui/theme.css; empty means the stylesheet did not load. */
export const THEME_PROBE_VARIABLE = '--sh-bg';

export interface ReloadStore { getItem(key: string): string | null; setItem(key: string, value: string): void }

/** Reloads unless one happened within the cooldown; returns whether it reloaded. */
export function reloadOnce(store: ReloadStore | undefined, now: number, reload: () => void): boolean {
  let last = -Infinity;
  try { const saved = store?.getItem(STALE_RELOAD_KEY); if (saved) last = Number(saved); } catch { last = -Infinity; }
  if (now - last < RELOAD_COOLDOWN_MS) return false;
  try { store?.setItem(STALE_RELOAD_KEY, String(now)); } catch { /* storage blocked: still reload once */ }
  reload();
  return true;
}

export function stylesheetMissing(probe: string): boolean {
  return probe.trim() === '';
}

export function installStaleDeployReload() {
  if ((import.meta as ImportMeta & { env?: { DEV?: boolean } }).env?.DEV) return;
  const store = (() => { try { return sessionStorage; } catch { return undefined; } })();
  const reload = () => reloadOnce(store, Date.now(), () => location.reload());
  window.addEventListener('vite:preloadError', event => { event.preventDefault(); reload(); });
  window.addEventListener('load', () => {
    if (stylesheetMissing(getComputedStyle(document.documentElement).getPropertyValue(THEME_PROBE_VARIABLE))) reload();
  });
}
