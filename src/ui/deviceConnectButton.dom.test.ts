// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { mountDeviceConnectButton, toggleDevices, type DeviceConnectDeps } from './deviceConnectButton';

const fakeDevices = (cameras: boolean, sensors: boolean) => {
  const state = { cameras, sensors };
  const deps: DeviceConnectDeps = {
    camerasRunning: () => state.cameras,
    sensorsActive: () => state.sensors,
    stopCameras: vi.fn(async () => { state.cameras = false; }),
    startCameras: vi.fn(async () => { state.cameras = true; }),
    disconnectSensors: vi.fn(() => { state.sensors = false; }),
    reconnectSensors: vi.fn(() => { state.sensors = true; return 1; }),
  };
  return { state, deps };
};

it('disconnects cameras and sensors when anything is connected', async () => {
  const { state, deps } = fakeDevices(false, true);
  expect(await toggleDevices(deps)).toBe('disconnected');
  expect(deps.disconnectSensors).toHaveBeenCalled();
  expect(deps.stopCameras).toHaveBeenCalled();
  expect(state).toEqual({ cameras: false, sensors: false });
});

it('connects both when nothing is connected', async () => {
  const { state, deps } = fakeDevices(false, false);
  expect(await toggleDevices(deps)).toBe('connected');
  expect(deps.startCameras).toHaveBeenCalled();
  expect(deps.reconnectSensors).toHaveBeenCalled();
  expect(state).toEqual({ cameras: true, sensors: true });
});

it('labels the button by the connection state and flips it on click', async () => {
  const { deps } = fakeDevices(true, false);
  const button = document.createElement('button');
  button.hidden = true;
  const mounted = mountDeviceConnectButton(button, deps);
  expect(button.hidden).toBe(false);
  expect(button.textContent).toBe('Disconnect');
  button.click();
  await vi.waitFor(() => expect(button.textContent).toBe('Connect'));
  expect(button.disabled).toBe(false);
  mounted.dispose();
});

it('chooses a camera 2 distinct from camera 1 before connecting', async () => {
  const { chooseDistinctSecondCamera } = await import('./deviceConnectButton');
  const devices = [{ deviceId: 'a', kind: 'videoinput' }, { deviceId: 'mic', kind: 'audioinput' }, { deviceId: 'b', kind: 'videoinput' }];
  const second = { value: '' };
  expect(chooseDistinctSecondCamera(second, '', devices)).toBe(true);
  expect(second.value).toBe('b');
  const same = { value: 'b' };
  expect(chooseDistinctSecondCamera(same, 'b', devices)).toBe(true);
  expect(same.value).toBe('a');
  const kept = { value: 'a' };
  expect(chooseDistinctSecondCamera(kept, 'b', devices)).toBe(true);
  expect(kept.value).toBe('a');
  expect(chooseDistinctSecondCamera({ value: '' }, 'a', [devices[0]])).toBe(false);
});
