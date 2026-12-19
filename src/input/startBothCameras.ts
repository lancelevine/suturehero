/**
 * "Start 2 cameras + metric 3D" (moved out of src/tracking.ts, 2026-11-27): switch to two-camera
 * mode with simulated input off and metric 3D on, then start both cameras, explaining what is
 * still needed. Changing a control fires its change event, so the page reacts as to a click.
 */
export interface StartBothCamerasDeps {
  trackingMode: HTMLSelectElement;
  simulation: HTMLInputElement;
  stereoEnabled: HTMLInputElement;
  refreshCameraLists(): Promise<void>;
  /** The two selected camera device IDs. */
  selectedCameras(): { first: string; second: string };
  running(camera: 0 | 1): boolean;
  startPrimary(): Promise<void>;
  startSecondary(): Promise<void>;
  calibrated(): boolean;
  setStatus(text: string): void;
}

function setControl(control: HTMLInputElement | HTMLSelectElement, value: string | boolean) {
  if (typeof value === 'boolean') (control as HTMLInputElement).checked = value;
  else control.value = value;
  control.dispatchEvent(new Event('change'));
}

export async function startBothCameras(deps: StartBothCamerasDeps) {
  try {
    setControl(deps.trackingMode, 'stereo');
    setControl(deps.simulation, false);
    setControl(deps.stereoEnabled, true);
    deps.setStatus('Starting both cameras…');
    await deps.refreshCameraLists();
    const { first, second } = deps.selectedCameras();
    if (!second || (first && first === second)) {
      deps.setStatus('Select a second camera distinct from camera 1, then press this button again.');
      return;
    }
    if (!deps.running(0)) await deps.startPrimary();
    if (!deps.running(1)) await deps.startSecondary();
    deps.setStatus(deps.calibrated() ? 'Both cameras started; metric 3D enabled. Waiting for valid stereo marker matches.' : 'Both cameras started. Import a solved stereo calibration to enable metric triangulation.');
  } catch (error) {
    deps.setStatus('Stereo start failed: ' + String(error));
  }
}

/**
 * Start both cameras by themselves when the page opens with a stereo calibration saved (0.501, Lance: "start 2
 * cameras + metric 3D by default on refresh"). Off for automated checks (they start their own synthetic cameras) and
 * with `?autoStartCameras=0`.
 */
export function autoStartCameras(calibrated: boolean, search: string = (globalThis as { location?: { search?: string } }).location?.search ?? '', automated = typeof navigator !== 'undefined' && navigator.webdriver === true): boolean {
  return calibrated && !automated && new URLSearchParams(search).get('autoStartCameras') !== '0';
}

/** Wires the "start both cameras" button: disabled while the start sequence runs (moved out of tracking.ts 2026-12-12). */
export function mountStartBothCamerasButton(button: HTMLButtonElement, deps: StartBothCamerasDeps, autoStart = autoStartCameras(deps.calibrated())) {
  const run = async () => {
    button.disabled = true;
    try {
      await startBothCameras(deps);
    } finally {
      button.disabled = false;
    }
  };
  button.addEventListener('click', () => void run());
  // After the rest of the tracking page has loaded: run at mount, it reached page code not yet initialized
  // ("Cannot access 'refreshCameras' before initialization") and the cameras never started (fixed 0.507).
  if (autoStart) setTimeout(() => void run(), AUTO_START_DELAY_MS);
}

/** The automatic start waits this long after mounting, so the tracking page has finished loading (ms). */
export const AUTO_START_DELAY_MS = 0;
