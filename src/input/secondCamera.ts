// Second (stereo) camera start/stop, moved out of tracking.ts. Owns the
// camera-2 stream, its ready flag and a session counter that invalidates
// in-flight detection work when the camera stops or restarts.
export interface SecondCameraState {
  stream: MediaStream | null;
  ready: boolean;
  session: number;
}

export interface SecondCameraDeps {
  video: HTMLVideoElement;
  primarySelect: HTMLSelectElement;
  select: HTMLSelectElement;
  status: HTMLElement;
  startButton: HTMLButtonElement;
  stopButton: HTMLButtonElement;
  placeholder: HTMLElement;
  openCamera: (deviceId: string) => Promise<MediaStream>;
  /** Clear camera-2 detection state (detectors, markers, overlay). */
  resetPipeline: () => void;
  /** Load the camera-2 marker detector and flow tracker. */
  initializePipeline: () => Promise<unknown>;
  /** Called whenever the camera starts, stops or becomes ready. */
  changed: () => void;
}

export function createSecondCamera(deps: SecondCameraDeps) {
  const state: SecondCameraState = { stream: null, ready: false, session: 0 };

  async function stop() {
    deps.resetPipeline();
    state.session++;
    state.ready = false;
    state.stream?.getTracks().forEach(track => track.stop());
    state.stream = null;
    deps.video.srcObject = null;
    deps.startButton.disabled = false;
    deps.stopButton.disabled = true;
    deps.placeholder.style.display = '';
    deps.status.textContent = 'Second camera stopped';
    deps.changed();
  }

  async function start() {
    try {
      if (!deps.select.value) { deps.status.textContent = 'Select the second USB camera first.'; return; }
      if (deps.select.value === deps.primarySelect.value) { deps.status.textContent = 'Select a different camera from the primary camera.'; return; }
      await stop();
      const openingSession = state.session;
      const stream = await deps.openCamera(deps.select.value);
      // A stop or another start ran while the camera was opening: release this stream, keep theirs.
      if (openingSession !== state.session || state.stream) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      state.stream = stream;
      deps.video.srcObject = state.stream;
      await deps.video.play();
      deps.changed();
      deps.placeholder.style.display = 'none';
      deps.startButton.disabled = true;
      deps.stopButton.disabled = false;
      deps.status.textContent = 'Loading second marker detector…';
      const startedSession = state.session;
      await deps.initializePipeline();
      if (startedSession !== state.session) return;
      state.ready = true;
      deps.status.textContent = 'Second camera detecting markers independently.';
      deps.changed();
    } catch (error) {
      deps.status.textContent = 'Second camera error: ' + String(error);
      await stop();
      throw error;
    }
  }

  return { state, start, stop };
}

export interface SecondCameraControlDeps {
  select: HTMLSelectElement;
  status: HTMLElement;
  startButton: HTMLButtonElement;
  stopButton: HTMLButtonElement;
  storageKey: string;
  availableCameras: () => Promise<MediaDeviceInfo[]>;
  fillCameraSelect: (select: HTMLSelectElement, cameras: MediaDeviceInfo[], current: string, placeholder: string) => void;
  savedCamera: (key: string) => string;
  rememberCamera: (key: string, deviceId: string) => void;
}

/**
 * Camera 2's buttons, device list and remembered choice on the tracking page (moved out of
 * tracking.ts 2026-12-12). Returns the device-list refresh, which also runs once at mount.
 */
export function mountSecondCameraControls(camera: ReturnType<typeof createSecondCamera>, deps: SecondCameraControlDeps) {
  async function refreshList() {
    const current = deps.select.value || deps.savedCamera(deps.storageKey);
    deps.fillCameraSelect(deps.select, await deps.availableCameras(), current, 'Choose second camera');
  }
  deps.startButton.addEventListener('click', () => { void camera.start().catch(() => {}); });
  deps.stopButton.addEventListener('click', () => { void camera.stop(); });
  deps.select.addEventListener('change', () => {
    deps.rememberCamera(deps.storageKey, deps.select.value);
    if (camera.state.stream) void camera.stop();
  });
  void refreshList().catch(() => { deps.status.textContent = 'Connect both USB cameras and allow camera access.'; });
  return refreshList;
}
