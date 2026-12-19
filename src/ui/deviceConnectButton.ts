/**
 * Header Connect/Disconnect button (build 0.516, Lance): one click stops both cameras and disconnects
 * the Bluetooth jaw sensors; with nothing connected it reads "Connect" and starts both cameras and
 * reconnects the remembered sensors.
 */
export interface DeviceConnectDeps {
  camerasRunning(): boolean;
  sensorsActive(): boolean;
  stopCameras(): Promise<void>;
  startCameras(): Promise<void>;
  disconnectSensors(): void;
  /** Reconnect remembered sensors; returns how many are trying. */
  reconnectSensors(): number;
}

/** How often the label follows connections made elsewhere (ms). */
export const DEVICE_BUTTON_REFRESH_MS = 500;

export function devicesConnected(deps: Pick<DeviceConnectDeps, 'camerasRunning' | 'sensorsActive'>): boolean {
  return deps.camerasRunning() || deps.sensorsActive();
}

/** Disconnect everything when anything is connected, else connect everything. */
export async function toggleDevices(deps: DeviceConnectDeps): Promise<'disconnected' | 'connected'> {
  if (devicesConnected(deps)) {
    deps.disconnectSensors();
    await deps.stopCameras();
    return 'disconnected';
  }
  deps.reconnectSensors();
  await deps.startCameras();
  return 'connected';
}

export function mountDeviceConnectButton(button: HTMLButtonElement, deps: DeviceConnectDeps) {
  const refresh = () => {
    if (button.disabled) return;
    const connected = devicesConnected(deps);
    button.textContent = connected ? 'Disconnect' : 'Connect';
    button.title = connected ? 'Stop both cameras and disconnect the jaw sensors' : 'Start both cameras and reconnect the remembered jaw sensors';
    button.setAttribute('aria-pressed', String(connected));
  };
  button.hidden = false;
  button.addEventListener('click', async () => {
    if (button.disabled) return;
    button.disabled = true;
    button.textContent = devicesConnected(deps) ? 'Disconnecting…' : 'Connecting…';
    try {
      await toggleDevices(deps);
    } catch (error) {
      console.error(error);
    } finally {
      button.disabled = false;
      refresh();
    }
  });
  refresh();
  const timer = window.setInterval(refresh, DEVICE_BUTTON_REFRESH_MS);
  return { refresh, dispose: () => window.clearInterval(timer) };
}

/**
 * Before Connect starts both cameras: when camera 2 has no camera chosen, or the same one as camera 1,
 * choose another video input (the "Start 2 cameras" button otherwise stops and asks). An empty camera 1
 * choice means the browser default, usually the first device. Returns whether camera 2 now differs.
 */
export function chooseDistinctSecondCamera(second: { value: string }, first: string, devices: readonly { deviceId: string; kind?: string }[]): boolean {
  if (second.value && second.value !== first) return true;
  const videos = devices.filter((device) => !device.kind || device.kind === 'videoinput');
  const primary = first || videos[0]?.deviceId;
  const other = videos.find((device) => device.deviceId && device.deviceId !== primary);
  if (!other) return false;
  second.value = other.deviceId;
  return true;
}
