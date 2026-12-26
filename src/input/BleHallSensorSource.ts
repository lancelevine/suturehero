import type { HallInstrument, HallReadingListener, HallSensorSource } from './HallJawInput';

/**
 * Web Bluetooth source for the SutureHero jaw sensor (firmware/hall-jaw/hall-jaw.ino):
 * a Seeed XIAO nRF52840 reading an OH49E/SS49E linear Hall sensor. Chrome or Edge on a
 * computer or Android only; Safari (iPhone) has no Web Bluetooth.
 */
export const HALL_SERVICE_UUID = '5a1e0001-8f6c-4b8e-9d2a-3c4b5e6f7a80';
export const HALL_READING_UUID = '5a1e0002-8f6c-4b8e-9d2a-3c4b5e6f7a80';
export const HALL_DEVICE_NAME = 'SutureHero Jaw';
/** Gyro of boards with a motion sensor (XIAO nRF52840 Sense, firmware since 2026-12-26); optional. */
export const MOTION_READING_UUID = '5a1e0003-8f6c-4b8e-9d2a-3c4b5e6f7a80';
export const MOTION_PACKET_BYTES = 10;
/** Firmware sends the gyro in 1/16 degree per second steps. */
export const GYRO_STEPS_PER_DPS = 16;
/** Bytes per notification: raw uint16 + board time uint32, little-endian. */
export const HALL_PACKET_BYTES = 6;
/** Highest raw value of the board's 12-bit analog input. */
export const HALL_RAW_MAX = 4095;
/** Standard Bluetooth battery service and level (percent) characteristic. */
export const BATTERY_SERVICE = 'battery_service';
export const BATTERY_LEVEL = 'battery_level';

export interface HallPacket { raw: number; boardMs: number }

/** Decodes one notification, or null if it is not a valid packet. */
export function parseHallPacket(view: DataView): HallPacket | null {
  if (view.byteLength !== HALL_PACKET_BYTES) return null;
  const raw = view.getUint16(0, true);
  if (raw > HALL_RAW_MAX) return null;
  return { raw, boardMs: view.getUint32(2, true) };
}

/** One gyro reading in the board's axes: angular velocity (radians per second) and board time (ms). */
export interface MotionPacket { gyro: [number, number, number]; boardMs: number }

export function parseMotionPacket(view: DataView): MotionPacket | null {
  if (view.byteLength !== MOTION_PACKET_BYTES) return null;
  const radiansPerStep = Math.PI / 180 / GYRO_STEPS_PER_DPS;
  const gyro: [number, number, number] = [0, 1, 2].map((axis) => view.getInt16(axis * 2, true) * radiansPerStep) as [number, number, number];
  return { gyro, boardMs: view.getUint32(6, true) };
}

/** Minimal Web Bluetooth types (not in TypeScript's DOM library). */
interface BluetoothCharacteristic extends EventTarget {
  value?: DataView;
  readValue?(): Promise<DataView>;
  startNotifications(): Promise<BluetoothCharacteristic>;
  stopNotifications(): Promise<BluetoothCharacteristic>;
}
interface BluetoothServer {
  connected: boolean;
  getPrimaryService(uuid: string): Promise<{ getCharacteristic(uuid: string): Promise<BluetoothCharacteristic> }>;
  disconnect(): void;
}
export interface BluetoothDeviceLike extends EventTarget {
  id?: string;
  name?: string;
  gatt?: { connect(): Promise<BluetoothServer> };
  /** Chrome: report advertisements from an already permitted device (used to reconnect when it is back in range). */
  watchAdvertisements?(options?: { signal?: AbortSignal }): Promise<void>;
}
interface BluetoothLike {
  requestDevice(options: { filters: Array<{ services: string[] }>; optionalServices?: string[] }): Promise<BluetoothDeviceLike>;
  /** Chrome: devices this site was already allowed to use (no device chooser needed). */
  getDevices?(): Promise<BluetoothDeviceLike[]>;
}

export function webBluetooth(): BluetoothLike | null {
  return (navigator as Navigator & { bluetooth?: BluetoothLike }).bluetooth ?? null;
}

/** A board this site was allowed to use before, by Chrome's device id, or null (not remembered, or the browser cannot list devices). */
export async function knownHallDevice(id: string | undefined): Promise<BluetoothDeviceLike | null> {
  const bluetooth = webBluetooth();
  if (!id || !bluetooth?.getDevices) return null;
  try {
    return (await bluetooth.getDevices()).find((device) => device.id === id) ?? null;
  } catch {
    return null;
  }
}

/**
 * After a page refresh, Chrome's `gatt.connect()` on a remembered board can wait forever until Chrome has heard the
 * board advertise again (Lance, 2026-12-19: "it says reconnecting but doesn't do it"). Reconnects therefore listen for
 * an advertisement first (ADVERTISEMENT_WAIT_MS at most) and give each connect CONNECT_TIMEOUT_MS before retrying.
 */
export const ADVERTISEMENT_WAIT_MS = 10000;
export const CONNECT_TIMEOUT_MS = 8000;

/** Rejects with `message` if `promise` has not settled within `ms`. */
export function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then((value) => { clearTimeout(timer); resolve(value); }, (error) => { clearTimeout(timer); reject(error); });
  });
}

/**
 * Wait until a remembered board advertises (it is on and in range), at most `ms`. Resolves true when heard, false on
 * timeout or where the browser cannot watch advertisements (then the caller simply tries to connect).
 */
export async function waitForAdvertisement(device: BluetoothDeviceLike, ms = ADVERTISEMENT_WAIT_MS): Promise<boolean> {
  if (!device.watchAdvertisements) return false;
  const stop = new AbortController();
  try {
    return await new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => resolve(false), ms);
      device.addEventListener('advertisementreceived', () => { clearTimeout(timer); resolve(true); }, { once: true, signal: stop.signal });
      device.watchAdvertisements!({ signal: stop.signal }).catch(() => { clearTimeout(timer); resolve(false); });
    });
  } finally {
    stop.abort();
  }
}

/** Streams one sensor's readings for one instrument. `start` must run from a click (browser rule). */
export class BleHallSensorSource implements HallSensorSource {
  private server: BluetoothServer | null = null;
  private characteristic: BluetoothCharacteristic | null = null;
  private _device: BluetoothDeviceLike | null = null;
  /** The board this source was last connected to. */
  get device() { return this._device; }
  private readonly onValue = () => {
    const view = this.characteristic?.value;
    const packet = view ? parseHallPacket(view) : null;
    if (packet && this.listener) this.listener({ instrument: this.instrument(), raw: packet.raw, at: packet.boardMs });
  };
  private readonly onDisconnect = () => this.disconnected?.();
  private listener: HallReadingListener | null = null;

  constructor(private readonly instrument: () => HallInstrument, private readonly disconnected?: () => void) {}

  get deviceName() { return this._device?.name ?? HALL_DEVICE_NAME; }
  /** Chrome's id for the connected board, remembered to reconnect to it later. */
  get deviceId() { return this._device?.id; }

  /** Ask the user to choose a board (must run from a click), then connect. */
  async start(listener: HallReadingListener) {
    const bluetooth = webBluetooth();
    if (!bluetooth) throw new Error('This browser has no Bluetooth support · use Chrome or Edge on a computer');
    await this.startWith(await bluetooth.requestDevice({ filters: [{ services: [HALL_SERVICE_UUID] }], optionalServices: [BATTERY_SERVICE] }), listener);
  }

  /** Connect to a board the site may already use (from `knownHallDevice`), without the chooser. */
  async startWith(device: BluetoothDeviceLike, listener: HallReadingListener) {
    this.listener = listener;
    if (this._device !== device) {
      this._device?.removeEventListener('gattserverdisconnected', this.onDisconnect);
      this._device = device;
      this._device.addEventListener('gattserverdisconnected', this.onDisconnect);
    }
    if (!this._device.gatt) throw new Error('The sensor offers no Bluetooth services');
    this.server = await withTimeout(this._device.gatt.connect(), CONNECT_TIMEOUT_MS, 'The sensor did not answer');
    const service = await this.server.getPrimaryService(HALL_SERVICE_UUID);
    this.characteristic = await service.getCharacteristic(HALL_READING_UUID);
    this.characteristic.addEventListener('characteristicvaluechanged', this.onValue);
    await this.characteristic.startNotifications();
    void this.watchBattery(this.server);
    void this.watchMotion(service);
  }

  /** Battery charge (0–100 %) when the board reports it (firmware since 2026-11-23), else null. */
  batteryPercent: number | null = null;
  /** Called when the battery level changes. */
  onBattery?: (percent: number) => void;
  private async watchBattery(server: BluetoothServer) {
    try {
      const level = await (await server.getPrimaryService(BATTERY_SERVICE)).getCharacteristic(BATTERY_LEVEL);
      const update = (view?: DataView) => {
        if (!view || view.byteLength < 1) return;
        this.batteryPercent = Math.min(100, view.getUint8(0));
        this.onBattery?.(this.batteryPercent);
      };
      level.addEventListener('characteristicvaluechanged', () => update(level.value));
      if (level.readValue) update(await level.readValue());
      await level.startNotifications();
    } catch {
      // Older firmware, or a board first allowed before battery access was requested: no level.
    }
  }

  /** Called with each gyro reading when the board has a motion sensor. */
  onMotion?: (packet: MotionPacket) => void;
  /** The connected board sends gyro readings. */
  hasMotion = false;
  private async watchMotion(service: { getCharacteristic(uuid: string): Promise<BluetoothCharacteristic> }) {
    this.hasMotion = false;
    try {
      const motion = await service.getCharacteristic(MOTION_READING_UUID);
      motion.addEventListener('characteristicvaluechanged', () => {
        const packet = motion.value ? parseMotionPacket(motion.value) : null;
        if (packet) this.onMotion?.(packet);
      });
      await motion.startNotifications();
      this.hasMotion = true;
    } catch {
      // Board without a motion sensor, or older firmware: jaw readings only.
    }
  }

  stop() {
    this.hasMotion = false;
    this.characteristic?.removeEventListener('characteristicvaluechanged', this.onValue);
    this._device?.removeEventListener('gattserverdisconnected', this.onDisconnect);
    if (this.server?.connected) this.server.disconnect();
    this.characteristic = null;
    this.server = null;
    this.listener = null;
  }
}
