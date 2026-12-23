import {
  BOARD_REV_A_NAME,
  BOARD_REV_B_NAME,
  SETTINGS_SIZE,
  SETTINGS_VERSION,
  cloneSettings,
  createDefaultSettings,
  decodeSettings,
  encodeSettings,
  getRebootReasons,
  resolveControllerName,
  validateSettings,
  type ControllerSettings,
  type LedGameProfile,
  type OutputMode,
} from './settings';

export const USB_VID = 0xcafe;
export const CONFIG_USAGE_PAGE = 0xff60;
export const CONFIG_USAGE = 0x61;

export const PACKET_SIZE = 64;
export const PAYLOAD_MAX = 60;

export const CMD_GET_INFO = 0x01;
export const CMD_READ_CONFIG = 0x02;
export const CMD_WRITE_CONFIG = 0x03;
export const CMD_APPLY_CONFIG = 0x04;
export const CMD_SAVE_FLASH = 0x05;
export const CMD_RESET_DEFAULTS = 0x06;
export const CMD_GET_LIVE_STATE = 0x07;
export const CMD_REBOOT = 0x08;
export const CMD_ENTER_BOOTSEL = 0x09;
export const CMD_SIGNAL_CONTROL = 0x0a;
export const CMD_SIGNAL_READ = 0x0b;

export const STATUS_OK = 0x00;
export const STATUS_ERR_CMD = 0x01;
export const STATUS_ERR_RANGE = 0x02;
export const STATUS_ERR_INVALID = 0x03;
export const STATUS_ERR_FLASH = 0x04;

export interface DeviceInfo {
  productName: string;
  boardName: string;
  boardRev: 0 | 1;
  firmwareVersion: string;
  schemaVersion: number;
  settingsSize: number;
  activeMode: OutputMode;
  activeLedProfile: LedGameProfile;
  isDemo: boolean;
}

export interface LiveState {
  buttonsMask: number;
  encPos: [number, number];
  encRaw: [number, number];
  activeMode: OutputMode;
  hidLightsActive: boolean;
}

export interface SignalEvent {
  tsUs: number;
  swIndex: number;
  raw: boolean;
  cooked: boolean;
  rawChanged: boolean;
  cookedChanged: boolean;
}

export interface SignalBatch {
  nowUs: number;
  rawMask: number;
  cookedMask: number;
  overflow: boolean;
  moreQueued: boolean;
  events: SignalEvent[];
}

export interface ApplyResult {
  rebootRequired: boolean;
}

export interface ControllerClient {
  readonly isDemo: boolean;
  readonly productName: string;
  getInfo(): Promise<DeviceInfo>;
  readConfig(): Promise<ControllerSettings>;
  writeAndApplyConfig(settings: ControllerSettings): Promise<ApplyResult>;
  saveFlash(): Promise<void>;
  resetDefaults(): Promise<ControllerSettings>;
  getLiveState(): Promise<LiveState>;
  setSignalCapture(enabled: boolean): Promise<void>;
  readSignalBatch(): Promise<SignalBatch>;
  reboot(): Promise<void>;
  enterBootsel(): Promise<void>;
  disconnect(): Promise<void>;
  onDisconnect(cb: () => void): void;
}

interface WebHIDCollection {
  usagePage: number;
  usage: number;
}

interface WebHIDInputReportEvent extends Event {
  reportId: number;
  data: DataView;
}

interface WebHIDDevice extends EventTarget {
  opened: boolean;
  vendorId: number;
  productId: number;
  productName: string;
  collections: WebHIDCollection[];
  open(): Promise<void>;
  close(): Promise<void>;
  sendReport(reportId: number, data: BufferSource): Promise<void>;
  addEventListener(type: 'inputreport', listener: (ev: WebHIDInputReportEvent) => void): void;
  removeEventListener(type: 'inputreport', listener: (ev: WebHIDInputReportEvent) => void): void;
}

interface WebHIDConnectionEvent extends Event {
  device: WebHIDDevice;
}

interface WebHIDApi extends EventTarget {
  requestDevice(options: {
    filters: Array<{ vendorId?: number; productId?: number; usagePage?: number; usage?: number }>;
  }): Promise<WebHIDDevice[]>;
  getDevices(): Promise<WebHIDDevice[]>;
  addEventListener(type: 'disconnect', listener: (ev: WebHIDConnectionEvent) => void): void;
  removeEventListener(type: 'disconnect', listener: (ev: WebHIDConnectionEvent) => void): void;
}

function getWebHid(): WebHIDApi | undefined {
  return (navigator as Navigator & { hid?: WebHIDApi }).hid;
}

export function isWebHidSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof getWebHid() !== 'undefined';
}

function statusMessage(status: number): string {
  switch (status) {
    case STATUS_ERR_CMD:
      return 'Controller did not recognize the command.';
    case STATUS_ERR_RANGE:
      return 'Packet offset or length out of range.';
    case STATUS_ERR_INVALID:
      return 'Controller rejected invalid configuration values.';
    case STATUS_ERR_FLASH:
      return 'Controller failed to write settings to flash.';
    default:
      return `Controller returned error code 0x${status.toString(16).toUpperCase()}.`;
  }
}

export class WebHidControllerClient implements ControllerClient {
  readonly isDemo = false;
  private device: WebHIDDevice;
  private seq = 0;
  private queue: Promise<unknown> = Promise.resolve();
  private pending: {
    cmd: number;
    seq: number;
    resolve: (pkt: Uint8Array) => void;
    reject: (err: Error) => void;
    timer: number;
  } | null = null;
  private disconnectCallbacks: Array<() => void> = [];
  private handleInputReport: (ev: WebHIDInputReportEvent) => void;
  private handleHidDisconnect: (ev: WebHIDConnectionEvent) => void;

  private constructor(device: WebHIDDevice) {
    this.device = device;
    this.handleInputReport = (ev) => {
      const pkt = new Uint8Array(ev.data.buffer, ev.data.byteOffset, ev.data.byteLength);
      if (!this.pending || pkt.length < 4) return;
      if (pkt[0] === ((this.pending.cmd | 0x80) & 0xff) && pkt[1] === this.pending.seq) {
        const p = this.pending;
        this.pending = null;
        window.clearTimeout(p.timer);
        p.resolve(new Uint8Array(pkt));
      }
    };
    this.handleHidDisconnect = (ev) => {
      if (ev.device === this.device) {
        this.cleanup();
        for (const cb of this.disconnectCallbacks) cb();
      }
    };
    this.device.addEventListener('inputreport', this.handleInputReport);
    getWebHid()?.addEventListener('disconnect', this.handleHidDisconnect);
  }

  get productName(): string {
    return this.device.productName || BOARD_REV_A_NAME;
  }

  static async requestAndConnect(): Promise<WebHidControllerClient> {
    const hid = getWebHid();
    if (!hid) {
      throw new Error('WebHID is not supported in this browser. Use Chrome or Edge.');
    }
    const devices = await hid.requestDevice({
      filters: [{ vendorId: USB_VID, usagePage: CONFIG_USAGE_PAGE, usage: CONFIG_USAGE }],
    });
    if (!devices.length) {
      throw new Error('No controller selected.');
    }
    const device = devices[0];
    if (!device.opened) {
      await device.open();
    }
    return new WebHidControllerClient(device);
  }

  onDisconnect(cb: () => void): void {
    this.disconnectCallbacks.push(cb);
  }

  private cleanup(): void {
    this.device.removeEventListener('inputreport', this.handleInputReport);
    getWebHid()?.removeEventListener('disconnect', this.handleHidDisconnect);
    if (this.pending) {
      window.clearTimeout(this.pending.timer);
      this.pending.reject(new Error('Controller disconnected.'));
      this.pending = null;
    }
  }

  async disconnect(): Promise<void> {
    this.cleanup();
    if (this.device.opened) {
      await this.device.close();
    }
  }

  private sendCommand(
    cmd: number,
    arg0 = 0,
    arg1 = 0,
    payload?: Uint8Array,
    expectReply = true,
  ): Promise<Uint8Array> {
    const run = async (): Promise<Uint8Array> => {
      const seq = (this.seq = (this.seq + 1) & 0xff);
      const out = new Uint8Array(PACKET_SIZE);
      out[0] = cmd & 0xff;
      out[1] = seq;
      out[2] = arg0 & 0xff;
      out[3] = arg1 & 0xff;
      if (payload) {
        out.set(payload.subarray(0, PAYLOAD_MAX), 4);
      }

      if (!expectReply) {
        await this.device.sendReport(0, out);
        return new Uint8Array(0);
      }

      const replyPromise = new Promise<Uint8Array>((resolve, reject) => {
        const timer = window.setTimeout(() => {
          if (this.pending && this.pending.seq === seq) {
            this.pending = null;
            reject(new Error('Timed out waiting for controller response.'));
          }
        }, 1500);
        this.pending = { cmd, seq, resolve, reject, timer };
      });

      await this.device.sendReport(0, out);
      const reply = await replyPromise;
      const status = reply[2];
      if (status !== STATUS_OK) {
        throw new Error(statusMessage(status));
      }
      return reply;
    };

    const next = this.queue.then(run, run);
    this.queue = next.catch(() => {});
    return next;
  }

  async getInfo(): Promise<DeviceInfo> {
    const reply = await this.sendCommand(CMD_GET_INFO);
    const view = new DataView(reply.buffer, reply.byteOffset, reply.byteLength);
    const fwMajor = reply[4];
    const fwMinor = reply[5];
    const fwPatch = reply[6];
    const schemaVersion = reply[7];
    const settingsSize = view.getUint16(8, true);
    const activeMode: OutputMode = reply[10] === 1 ? 1 : 0;
    const boardRev: 0 | 1 = reply[11] === 1 ? 1 : 0;
    const profileRaw = reply[12];
    const activeLedProfile = (profileRaw >= 1 && profileRaw <= 3 ? profileRaw : 0) as LedGameProfile;
    return {
      productName: this.productName,
      boardName: boardRev === 1 ? BOARD_REV_B_NAME : BOARD_REV_A_NAME,
      boardRev,
      firmwareVersion: `v${fwMajor}.${fwMinor}.${fwPatch}`,
      schemaVersion,
      settingsSize,
      activeMode,
      activeLedProfile,
      isDemo: false,
    };
  }

  async readConfig(): Promise<ControllerSettings> {
    const raw = new Uint8Array(SETTINGS_SIZE);
    for (let offset = 0; offset < SETTINGS_SIZE; offset += PAYLOAD_MAX) {
      const len = Math.min(PAYLOAD_MAX, SETTINGS_SIZE - offset);
      const reply = await this.sendCommand(CMD_READ_CONFIG, offset, len);
      const got = reply[3];
      raw.set(reply.subarray(4, 4 + got), offset);
    }
    return decodeSettings(raw);
  }

  async writeAndApplyConfig(settings: ControllerSettings): Promise<ApplyResult> {
    const raw = encodeSettings(settings);
    for (let offset = 0; offset < raw.length; offset += PAYLOAD_MAX) {
      const slice = raw.subarray(offset, Math.min(raw.length, offset + PAYLOAD_MAX));
      await this.sendCommand(CMD_WRITE_CONFIG, offset, slice.length, slice);
    }
    const reply = await this.sendCommand(CMD_APPLY_CONFIG);
    return { rebootRequired: reply[4] !== 0 };
  }

  async saveFlash(): Promise<void> {
    await this.sendCommand(CMD_SAVE_FLASH);
  }

  async resetDefaults(): Promise<ControllerSettings> {
    await this.sendCommand(CMD_RESET_DEFAULTS);
    return this.readConfig();
  }

  async getLiveState(): Promise<LiveState> {
    const reply = await this.sendCommand(CMD_GET_LIVE_STATE);
    const view = new DataView(reply.buffer, reply.byteOffset, reply.byteLength);
    return {
      buttonsMask: view.getUint16(4, true),
      encPos: [reply[6], reply[7]],
      encRaw: [view.getUint32(8, true), view.getUint32(12, true)],
      activeMode: reply[16] === 1 ? 1 : 0,
      hidLightsActive: reply[17] !== 0,
    };
  }

  async setSignalCapture(enabled: boolean): Promise<void> {
    await this.sendCommand(CMD_SIGNAL_CONTROL, enabled ? 1 : 0, 0);
  }

  async readSignalBatch(): Promise<SignalBatch> {
    const reply = await this.sendCommand(CMD_SIGNAL_READ);
    const view = new DataView(reply.buffer, reply.byteOffset, reply.byteLength);
    const nowUs = view.getUint32(4, true);
    const rawMask = view.getUint16(8, true);
    const cookedMask = view.getUint16(10, true);
    const count = Math.min(8, reply[12]);
    const batchFlags = reply[13];
    const events: SignalEvent[] = [];
    for (let i = 0; i < count; i++) {
      const off = 14 + i * 6;
      const tsUs = view.getUint32(off, true);
      const swIndex = reply[off + 4];
      const evFlags = reply[off + 5];
      events.push({
        tsUs,
        swIndex,
        raw: (evFlags & 0x01) !== 0,
        cooked: (evFlags & 0x02) !== 0,
        rawChanged: (evFlags & 0x04) !== 0,
        cookedChanged: (evFlags & 0x08) !== 0,
      });
    }
    return {
      nowUs,
      rawMask,
      cookedMask,
      overflow: (batchFlags & 0x01) !== 0,
      moreQueued: (batchFlags & 0x02) !== 0,
      events,
    };
  }

  async reboot(): Promise<void> {
    await this.sendCommand(CMD_REBOOT, 0, 0, undefined, false);
  }

  async enterBootsel(): Promise<void> {
    await this.sendCommand(CMD_ENTER_BOOTSEL, 0, 0, undefined, false);
  }
}

export class DemoControllerClient implements ControllerClient {
  readonly isDemo = true;
  readonly productName = `${BOARD_REV_A_NAME} (Dev Demo)`;
  private ramSettings: ControllerSettings = createDefaultSettings();
  private flashSettings: ControllerSettings = createDefaultSettings();
  private bootSettings: ControllerSettings = createDefaultSettings();
  private buttonsMask = 0;
  private encRaw: [number, number] = [0, 0];
  private encScaled: [number, number] = [0, 0];
  private encRem: [number, number] = [0, 0];
  private hidLightsActive = false;
  private signalActive = false;
  private signalQueue: SignalEvent[] = [];
  private disconnectCallbacks: Array<() => void> = [];

  private demoNowUs(): number {
    return (Math.floor(performance.now() * 1000) >>> 0);
  }

  toggleDemoButton(index: number): void {
    const nextState = ((this.buttonsMask >> index) & 1) === 0;
    this.buttonsMask ^= 1 << index;
    if (this.signalActive) {
      this.enqueueSyntheticBounce(index, nextState);
    }
  }

  simulateDemoBounce(index: number): void {
    // Emit a realistic synthetic Omron microswitch press with chatter (1.2 to 5.5 ms)
    const baseUs = this.demoNowUs();
    const mode = this.ramSettings.debounceMode; // 0=Asym Eager, 1=Deferred, 2=Sym Eager
    const isDeferred = mode === 1;
    const dbUs = Math.max(0, this.ramSettings.swDebounceUs[index] ?? 10000);
    const bouncePairs = 2 + ((index + Math.floor(Math.random() * 3)) % 3); // 2 to 4 bounce glitches
    let t = baseUs;
    let raw = true;
    const rawTimes: Array<{ tsUs: number; raw: boolean }> = [];
    for (let k = 0; k < bouncePairs * 2 + 1; k++) {
      rawTimes.push({ tsUs: t >>> 0, raw });
      raw = !raw;
      t += Math.round(280 + Math.random() * 680);
    }
    const lastRawTs = rawTimes[rawTimes.length - 1].tsUs;
    const cookedTs = isDeferred ? ((lastRawTs + dbUs) >>> 0) : rawTimes[0].tsUs;

    const combined: SignalEvent[] = [];
    for (let k = 0; k < rawTimes.length; k++) {
      const ev = rawTimes[k];
      const cookedNow = !isDeferred;
      const cookedChanged = !isDeferred && k === 0;
      combined.push({
        tsUs: ev.tsUs,
        swIndex: index,
        raw: ev.raw,
        cooked: cookedNow,
        rawChanged: true,
        cookedChanged,
      });
    }
    if (isDeferred) {
      combined.push({
        tsUs: cookedTs,
        swIndex: index,
        raw: true,
        cooked: true,
        rawChanged: false,
        cookedChanged: true,
      });
    }
    this.signalQueue.push(...combined);
    this.buttonsMask |= 1 << index;
  }

  private enqueueSyntheticBounce(index: number, targetPressed: boolean): void {
    const baseUs = this.demoNowUs();
    const mode = this.ramSettings.debounceMode; // 0=Asym Eager, 1=Deferred, 2=Sym Eager
    const dbUs = Math.max(0, this.ramSettings.swDebounceUs[index] ?? 10000);
    const chatterPairs = 1 + Math.floor(Math.random() * 3);
    let t = baseUs;
    let raw = targetPressed;
    const edges: Array<{ tsUs: number; raw: boolean }> = [];
    for (let k = 0; k < chatterPairs * 2 + 1; k++) {
      edges.push({ tsUs: t >>> 0, raw });
      raw = !raw;
      t += Math.round(250 + Math.random() * 620);
    }
    const settledTs = edges[edges.length - 1].tsUs;
    const immediateCooked = mode === 2 || (mode === 0 && targetPressed);
    for (let k = 0; k < edges.length; k++) {
      const ev = edges[k];
      this.signalQueue.push({
        tsUs: ev.tsUs,
        swIndex: index,
        raw: ev.raw,
        cooked: immediateCooked ? targetPressed : !targetPressed,
        rawChanged: true,
        cookedChanged: immediateCooked && k === 0,
      });
    }
    if (!immediateCooked) {
      this.signalQueue.push({
        tsUs: (settledTs + dbUs) >>> 0,
        swIndex: index,
        raw: targetPressed,
        cooked: targetPressed,
        rawChanged: false,
        cookedChanged: true,
      });
    }
  }

  async setSignalCapture(enabled: boolean): Promise<void> {
    this.signalActive = enabled;
    this.signalQueue = [];
  }

  async readSignalBatch(): Promise<SignalBatch> {
    const nowUs = this.demoNowUs();
    const ready: SignalEvent[] = [];
    const remaining: SignalEvent[] = [];
    for (const ev of this.signalQueue) {
      // Only release events whose timestamp has arrived
      const diff = (nowUs - ev.tsUs) | 0;
      if (diff >= 0 && ready.length < 8) {
        ready.push(ev);
      } else {
        remaining.push(ev);
      }
    }
    this.signalQueue = remaining;
    return {
      nowUs,
      rawMask: this.buttonsMask,
      cookedMask: this.buttonsMask,
      overflow: false,
      moreQueued: remaining.some((ev) => ((nowUs - ev.tsUs) | 0) >= 0),
      events: ready,
    };
  }

  spinDemoEncoder(index: 0 | 1, delta: number): void {
    const dir = this.ramSettings.encRev[index] ? 1 : -1;
    const rawDelta = delta * dir;
    this.encRaw[index] = (this.encRaw[index] + rawDelta) >>> 0;
    this.encScaled[index] += rawDelta;
  }

  toggleDemoSpiceSignal(): void {
    this.hidLightsActive = !this.hidLightsActive;
  }

  async getInfo(): Promise<DeviceInfo> {
    return {
      productName: `${resolveControllerName(this.bootSettings)} (Dev Demo)`,
      boardName: BOARD_REV_A_NAME,
      boardRev: 0,
      firmwareVersion: 'v8.0.0-dev',
      schemaVersion: SETTINGS_VERSION,
      settingsSize: SETTINGS_SIZE,
      activeMode: this.bootSettings.defaultMode,
      activeLedProfile: this.bootSettings.ledGameProfile,
      isDemo: true,
    };
  }

  async readConfig(): Promise<ControllerSettings> {
    return cloneSettings(this.ramSettings);
  }

  async writeAndApplyConfig(settings: ControllerSettings): Promise<ApplyResult> {
    const issues = validateSettings(settings);
    if (issues.length > 0) {
      throw new Error(issues[0].message);
    }
    this.ramSettings = cloneSettings(settings);
    this.encRem = [0, 0];
    const rebootReasons = getRebootReasons(this.bootSettings, this.ramSettings);
    return { rebootRequired: rebootReasons.length > 0 };
  }

  async saveFlash(): Promise<void> {
    this.flashSettings = cloneSettings(this.ramSettings);
  }

  async resetDefaults(): Promise<ControllerSettings> {
    this.ramSettings = createDefaultSettings();
    this.flashSettings = createDefaultSettings();
    return cloneSettings(this.ramSettings);
  }

  async getLiveState(): Promise<LiveState> {
    const pulse = Math.max(1, this.ramSettings.encPpr * 4);
    const div = Math.max(1, Math.min(100, Math.round(this.ramSettings.encDivider)));
    const quantize = (cur: number): number => {
      const val = ((cur % pulse) + pulse) % pulse;
      if (div <= 1) return Math.floor((val * 256) / pulse) & 0xff;
      const steps = Math.max(2, Math.floor((256 + Math.floor(div / 2)) / div));
      const step = Math.min(steps - 1, Math.floor((val * steps) / pulse));
      return Math.floor((step * 256) / steps) & 0xff;
    };
    const pos0 = quantize(this.encScaled[0]);
    const pos1 = quantize(this.encScaled[1]);
    return {
      buttonsMask: this.buttonsMask,
      encPos: [pos0, pos1],
      encRaw: [this.encRaw[0], this.encRaw[1]],
      activeMode: this.bootSettings.defaultMode,
      hidLightsActive: this.hidLightsActive,
    };
  }

  async reboot(): Promise<void> {
    this.ramSettings = cloneSettings(this.flashSettings);
    this.bootSettings = cloneSettings(this.flashSettings);
  }

  async enterBootsel(): Promise<void> {
    await this.disconnect();
  }

  async disconnect(): Promise<void> {
    for (const cb of this.disconnectCallbacks) cb();
  }

  onDisconnect(cb: () => void): void {
    this.disconnectCallbacks.push(cb);
  }
}
