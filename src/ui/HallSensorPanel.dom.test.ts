// @vitest-environment happy-dom
import { afterEach, expect, it } from 'vitest';
import { AUTO_RECONNECT_HINT, HALL_SETTINGS_KEY, mountHallSensorPanel } from './HallSensorPanel';

afterEach(() => {
  localStorage.clear();
  delete (navigator as { bluetooth?: unknown }).bluetooth;
});

it('explains how to get automatic reconnection when Chrome cannot list remembered boards (0.492)', () => {
  localStorage.setItem(HALL_SETTINGS_KEY, JSON.stringify({ sensors: [{ instrument: 'needleDriver', closed: 2700, open: 2000, deviceId: 'board-1' }] }));
  Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: async () => { throw new Error('unused'); } }, configurable: true });
  const host = document.createElement('div');
  mountHallSensorPanel(host, () => {});
  expect(host.textContent).toContain(AUTO_RECONNECT_HINT);
});

it('shows no hint for a board that was never connected', () => {
  Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: async () => { throw new Error('unused'); } }, configurable: true });
  const host = document.createElement('div');
  mountHallSensorPanel(host, () => {});
  expect(host.textContent).not.toContain(AUTO_RECONNECT_HINT);
});

it('reports, stops and restarts reconnection for the header Connect/Disconnect button (0.516)', () => {
  localStorage.setItem(HALL_SETTINGS_KEY, JSON.stringify({ sensors: [{ instrument: 'needleDriver', closed: 2700, open: 2000, deviceId: 'board-1' }, { instrument: 'forceps', closed: null, open: null }] }));
  Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: async () => { throw new Error('unused'); }, getDevices: async () => [] }, configurable: true });
  const host = document.createElement('div');
  const sensors = mountHallSensorPanel(host, () => {});
  // The remembered board starts reconnecting by itself when the page opens.
  expect(sensors.active()).toBe(true);
  sensors.disconnectAll();
  expect(sensors.active()).toBe(false);
  expect(host.querySelector('[data-hall-connect]')?.textContent).toBe('Connect sensor 1');
  // Only the remembered board can reconnect without the Chrome chooser.
  expect(sensors.reconnectAll()).toBe(1);
  expect(sensors.active()).toBe(true);
  sensors.disconnectAll();
});
