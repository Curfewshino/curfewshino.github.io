export const BOARD_REV_A_NAME = 'FluffyFlash V3 Rev A';
export const BOARD_REV_B_NAME = 'FluffyFlash V3 Rev B';

export const SW_COUNT = 11;
export const LED_COUNT = 10;
export const ENC_COUNT = 2;
export const WS2812B_ZONES = 2;

export const FIXED_SW_GPIO = [4, 6, 8, 10, 12, 14, 17, 18, 20, 27, 22] as const;
export const FIXED_LED_GPIO = [5, 7, 9, 11, 13, 15, 16, 19, 21, 26] as const;
export const FIXED_ENC_GPIO = [2, 0] as const;
export const FIXED_WS2812B_GPIO = 28;

export const SETTINGS_MAGIC = 0x46464347; // "FFCG"
export const SETTINGS_VERSION = 3;
export const SETTINGS_SIZE = 128;
export const CONTROLLER_NAME_MAX = 31;

export type OutputMode = 0 | 1; // 0 = Gamepad, 1 = Keyboard & Mouse
export type DebounceMode = 0 | 1 | 2; // 0 = Asym Eager, 1 = Deferred, 2 = Sym Eager
export type LedMode = 0 | 1 | 2; // 0 = Simulator Auto, 1 = Simulator Strict, 2 = Reactive Only
export type LedGameProfile = 0 | 1 | 2 | 3; // 0 = Generic, 1 = SDVX, 2 = IIDX, 3 = Pop'n
export type RgbMode = 0 | 1 | 2; // 0 = Color Cycle, 1 = Turbocharger, 2 = Breathing (Fade)

export interface LedProfileInfo {
  id: LedGameProfile;
  name: string;
  summary: string;
  buttons: string[];
  rgbZones: [string, string];
}

export const LED_GAME_PROFILES: Record<LedGameProfile, LedProfileInfo> = {
  0: {
    id: 0,
    name: 'Generic',
    summary: 'Standard Button 1-10 and RGB Zone 1-2 labels.',
    buttons: ['Button 1', 'Button 2', 'Button 3', 'Button 4', 'Button 5', 'Button 6', 'Button 7', 'Button 8', 'Button 9', 'Button 10'],
    rgbZones: ['Zone 1 (Red/Green/Blue 1)', 'Zone 2 (Red/Green/Blue 2)'],
  },
  1: {
    id: 1,
    name: 'SDVX (Simulator)',
    summary: 'Sound Voltex button lights plus Left/Right wing RGB sync.',
    buttons: ['BT-A', 'BT-B', 'BT-C', 'BT-D', 'FX-L', 'FX-R', 'Start', 'Aux 1', 'Aux 2', 'Aux 3'],
    rgbZones: ['Wing Left RGB', 'Wing Right RGB'],
  },
  2: {
    id: 2,
    name: 'IIDX (Simulator)',
    summary: '7 Keys + E1/E2/E3 button lights plus Left/Right neons RGB sync.',
    buttons: ['Key 1', 'Key 2', 'Key 3', 'Key 4', 'Key 5', 'Key 6', 'Key 7', 'E1 / Start', 'E2 / VEFX', 'E3 / Effect'],
    rgbZones: ['Neons Left RGB', 'Neons Right RGB'],
  },
  3: {
    id: 3,
    name: "Pop'n Music (Simulator)",
    summary: '9 Pop buttons + Start/Aux plus Left/Right cabinet lamp RGB sync.',
    buttons: ['Pop 1 (White L)', 'Pop 2 (Yellow L)', 'Pop 3 (Green L)', 'Pop 4 (Blue L)', 'Pop 5 (Red)', 'Pop 6 (Blue R)', 'Pop 7 (Green R)', 'Pop 8 (Yellow R)', 'Pop 9 (White R)', 'Start / Aux'],
    rgbZones: ['Lamp Left RGB', 'Lamp Right RGB'],
  },
};

export interface ControllerSettings {
  defaultMode: OutputMode;
  debounceMode: DebounceMode;
  ledMode: LedMode;
  ledGameProfile: LedGameProfile;
  bootOverrides: boolean;
  activityLedEnabled: boolean;
  rgbEnabled: boolean;
  rgbMode: RgbMode;
  encDebounce: boolean;
  encRev: [boolean, boolean];
  mouseSens: number;
  reactiveTimeoutUs: number;
  activityTimeoutUs: number;
  encPpr: number;
  encDivider: number;
  ws2812bLedSize: number;
  ledFadeEnabled: boolean;
  ledFadeInMs: number;
  ledFadeOutMs: number;
  swKeycode: number[];
  swDebounceUs: number[];
  controllerName: string;
}

export function resolveControllerName(
  s: Pick<ControllerSettings, 'controllerName' | 'ledGameProfile'>,
  boardRev: 0 | 1 = 0,
): string {
  const custom = s.controllerName.trim();
  if (custom.length > 0) return custom;
  switch (s.ledGameProfile) {
    case 1:
      return "Mayo's SDVX Controller";
    case 2:
      return "Mayo's IIDX Controller";
    case 3:
      return "Mayo's Pop'n Controller";
    default:
      return boardRev === 1 ? 'Fluffy Flash Rev B V3' : 'Fluffy Flash Rev A V3';
  }
}

export interface ValidationIssue {
  field: string;
  message: string;
}

export function createDefaultSettings(): ControllerSettings {
  return {
    defaultMode: 0,
    debounceMode: 0,
    ledMode: 0,
    ledGameProfile: 0,
    bootOverrides: true,
    activityLedEnabled: true,
    rgbEnabled: true,
    rgbMode: 0,
    encDebounce: false,
    encRev: [false, false],
    mouseSens: 1,
    reactiveTimeoutUs: 1000000,
    activityTimeoutUs: 100000,
    encPpr: 360,
    encDivider: 1,
    ws2812bLedSize: 10,
    ledFadeEnabled: false,
    ledFadeInMs: 40,
    ledFadeOutMs: 250,
    swKeycode: [0x07, 0x09, 0x0d, 0x0e, 0x06, 0x10, 0x04, 0x05, 0x0f, 0x08, 0x0a],
    swDebounceUs: Array.from({ length: SW_COUNT }, () => 10000),
    controllerName: '',
  };
}

export function cloneSettings(s: ControllerSettings): ControllerSettings {
  return {
    ...s,
    encRev: [s.encRev[0], s.encRev[1]],
    swKeycode: [...s.swKeycode],
    swDebounceUs: [...s.swDebounceUs],
  };
}

export function settingsEqual(a: ControllerSettings, b: ControllerSettings): boolean {
  const bytesA = encodeSettings(a);
  const bytesB = encodeSettings(b);
  for (let i = 0; i < bytesA.length; i++) {
    if (bytesA[i] !== bytesB[i]) return false;
  }
  return true;
}

export function crc32(bytes: Uint8Array, start = 0, end = bytes.length): number {
  let crc = 0xffffffff;
  for (let i = start; i < end; i++) {
    crc ^= bytes[i];
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Binary layout (128 bytes, little-endian, matches C controller_settings_t 1:1):
 *   0..3   uint32 magic (0x46464347 = "FFCG")
 *   4..5   uint16 version (3)
 *   6..7   uint16 size (128)
 *   8..11  uint32 crc32 (bytes 12..127)
 *   12     uint8  default_mode (0=Gamepad, 1=Keyboard/Mouse)
 *   13     uint8  debounce_mode (0=Asym Eager, 1=Deferred, 2=Sym Eager)
 *   14     uint8  led_mode (0=Spice64 Auto, 1=Spice64 Strict, 2=Reactive Only)
 *   15     uint8  led_game_profile (0=Generic, 1=SDVX, 2=IIDX, 3=Pop'n)
 *   16     uint8  boot_overrides (0/1)
 *   17     uint8  activity_led_enabled (0/1)
 *   18     uint8  rgb_enabled (0/1)
 *   19     uint8  rgb_mode (0=Color Cycle, 1=Turbocharger, 2=Breathing)
 *   20     uint8  enc_debounce (0/1)
 *   21..22 uint8  enc_rev[2]
 *   23     uint8  mouse_sens (1..32)
 *   24..27 uint32 reactive_timeout_us
 *   28..31 uint32 activity_timeout_us
 *   32..33 uint16 enc_ppr (1..4096)
 *   34     uint8  ws2812b_led_size (2..64, even)
 *   35     uint8  led_fade_enabled (0/1)
 *   36..46 uint8  sw_keycode[11]
 *   47     uint8  enc_divider (1..100, 0 treated as 1)
 *   48..91 uint32 sw_debounce_us[11]
 *   92..93 uint16 led_fade_in_ms (0..2000)
 *   94..95 uint16 led_fade_out_ms (0..2000)
 *   96..127 char  controller_name[32] (printable ASCII + NUL)
 */
export function encodeSettings(s: ControllerSettings): Uint8Array {
  const buf = new Uint8Array(SETTINGS_SIZE);
  const view = new DataView(buf.buffer);

  view.setUint32(0, SETTINGS_MAGIC, true);
  view.setUint16(4, SETTINGS_VERSION, true);
  view.setUint16(6, SETTINGS_SIZE, true);

  buf[12] = s.defaultMode & 1;
  buf[13] = Math.max(0, Math.min(2, s.debounceMode));
  buf[14] = Math.max(0, Math.min(2, s.ledMode));
  buf[15] = Math.max(0, Math.min(3, s.ledGameProfile));
  buf[16] = 1; // Boot button-hold overrides are always enabled by default
  buf[17] = s.activityLedEnabled ? 1 : 0;
  buf[18] = s.rgbEnabled ? 1 : 0;
  buf[19] = Math.max(0, Math.min(2, s.rgbMode));
  buf[20] = s.encDebounce ? 1 : 0;
  buf[21] = s.encRev[0] ? 1 : 0;
  buf[22] = s.encRev[1] ? 1 : 0;
  buf[23] = Math.max(1, Math.min(32, Math.round(s.mouseSens))) & 0xff;

  view.setUint32(24, Math.max(0, Math.round(s.reactiveTimeoutUs)) >>> 0, true);
  view.setUint32(28, Math.max(0, Math.round(s.activityTimeoutUs)) >>> 0, true);
  view.setUint16(32, Math.max(1, Math.min(4096, Math.round(s.encPpr))), true);
  buf[34] = Math.max(WS2812B_ZONES, Math.min(64, Math.round(s.ws2812bLedSize))) & 0xff;
  buf[35] = s.ledFadeEnabled ? 1 : 0;

  for (let i = 0; i < SW_COUNT; i++) {
    buf[36 + i] = (s.swKeycode[i] ?? 0) & 0xff;
  }
  buf[47] = Math.max(1, Math.min(100, Math.round(s.encDivider))) & 0xff;

  for (let i = 0; i < SW_COUNT; i++) {
    view.setUint32(48 + i * 4, Math.max(0, Math.round(s.swDebounceUs[i] ?? 10000)) >>> 0, true);
  }

  view.setUint16(92, Math.max(0, Math.min(2000, Math.round(s.ledFadeInMs))), true);
  view.setUint16(94, Math.max(0, Math.min(2000, Math.round(s.ledFadeOutMs))), true);

  const cleanName = s.controllerName.trim().slice(0, CONTROLLER_NAME_MAX);
  for (let i = 0; i < cleanName.length; i++) {
    const code = cleanName.charCodeAt(i);
    buf[96 + i] = code >= 0x20 && code <= 0x7e ? code : 0x20;
  }

  view.setUint32(8, crc32(buf, 12, SETTINGS_SIZE), true);
  return buf;
}

export function decodeSettings(buf: Uint8Array): ControllerSettings {
  if (buf.length < SETTINGS_SIZE) {
    throw new Error(`Config payload too short (${buf.length}/${SETTINGS_SIZE} bytes).`);
  }
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const magic = view.getUint32(0, true);
  if (magic !== SETTINGS_MAGIC) {
    throw new Error(`Invalid config magic: 0x${magic.toString(16).toUpperCase()}.`);
  }
  const version = view.getUint16(4, true);
  if (version !== SETTINGS_VERSION) {
    throw new Error(`Unsupported config schema v${version} (expected v${SETTINGS_VERSION}).`);
  }
  const size = view.getUint16(6, true);
  if (size !== SETTINGS_SIZE) {
    throw new Error(`Unexpected config size ${size} (expected ${SETTINGS_SIZE}).`);
  }
  const storedCrc = view.getUint32(8, true);
  const calcCrc = crc32(buf, 12, SETTINGS_SIZE);
  if (storedCrc !== calcCrc) {
    throw new Error('Config checksum mismatch.');
  }

  const swKeycode: number[] = [];
  const swDebounceUs: number[] = [];
  for (let i = 0; i < SW_COUNT; i++) {
    swKeycode.push(buf[36 + i]);
    swDebounceUs.push(view.getUint32(48 + i * 4, true));
  }

  const debounceModeRaw = buf[13];
  const ledModeRaw = buf[14];
  const ledProfileRaw = buf[15];
  const rgbModeRaw = buf[19];
  const encDividerRaw = buf[47];

  let controllerName = '';
  for (let i = 96; i < 127; i++) {
    if (buf[i] === 0) break;
    controllerName += String.fromCharCode(buf[i]);
  }

  return {
    defaultMode: buf[12] === 1 ? 1 : 0,
    debounceMode: (debounceModeRaw === 1 || debounceModeRaw === 2 ? debounceModeRaw : 0) as DebounceMode,
    ledMode: (ledModeRaw === 1 || ledModeRaw === 2 ? ledModeRaw : 0) as LedMode,
    ledGameProfile: (ledProfileRaw >= 1 && ledProfileRaw <= 3 ? ledProfileRaw : 0) as LedGameProfile,
    bootOverrides: buf[16] !== 0,
    activityLedEnabled: buf[17] !== 0,
    rgbEnabled: buf[18] !== 0,
    rgbMode: (rgbModeRaw === 1 || rgbModeRaw === 2 ? rgbModeRaw : 0) as RgbMode,
    encDebounce: buf[20] !== 0,
    encRev: [buf[21] !== 0, buf[22] !== 0],
    mouseSens: buf[23],
    reactiveTimeoutUs: view.getUint32(24, true),
    activityTimeoutUs: view.getUint32(28, true),
    encPpr: view.getUint16(32, true),
    encDivider: encDividerRaw >= 1 && encDividerRaw <= 100 ? encDividerRaw : 1,
    ws2812bLedSize: buf[34],
    ledFadeEnabled: buf[35] !== 0,
    ledFadeInMs: view.getUint16(92, true),
    ledFadeOutMs: view.getUint16(94, true),
    swKeycode,
    swDebounceUs,
    controllerName,
  };
}

export function validateSettings(s: ControllerSettings): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  for (let i = 0; i < SW_COUNT; i++) {
    const kc = s.swKeycode[i];
    if (!Number.isInteger(kc) || kc < 0 || kc > 247) {
      issues.push({ field: `swKeycode.${i}`, message: `BTN ${i + 1} keycode must be between 0 and 247.` });
    }
    const db = s.swDebounceUs[i];
    if (!Number.isFinite(db) || db < 0 || db > 100000) {
      issues.push({
        field: `swDebounceUs.${i}`,
        message: `BTN ${i + 1} debounce must be between 0 and 100 ms.`,
      });
    }
  }

  if (!Number.isFinite(s.reactiveTimeoutUs) || s.reactiveTimeoutUs < 10000 || s.reactiveTimeoutUs > 10000000) {
    issues.push({ field: 'reactiveTimeoutUs', message: 'Reactive timeout must be between 10 ms and 10,000 ms.' });
  }
  if (!Number.isFinite(s.activityTimeoutUs) || s.activityTimeoutUs < 10000 || s.activityTimeoutUs > 5000000) {
    issues.push({ field: 'activityTimeoutUs', message: 'Activity LED timeout must be between 10 ms and 5,000 ms.' });
  }
  if (!Number.isInteger(s.encPpr) || s.encPpr < 1 || s.encPpr > 4096) {
    issues.push({ field: 'encPpr', message: 'Encoder PPR must be between 1 and 4096.' });
  }
  if (!Number.isInteger(s.encDivider) || s.encDivider < 1 || s.encDivider > 100) {
    issues.push({ field: 'encDivider', message: 'Encoder PPR divider must be between 1 and 100.' });
  }
  if (!Number.isInteger(s.mouseSens) || s.mouseSens < 1 || s.mouseSens > 32) {
    issues.push({ field: 'mouseSens', message: 'Mouse sensitivity must be between 1 and 32.' });
  }
  if (
    !Number.isInteger(s.ws2812bLedSize) ||
    s.ws2812bLedSize < WS2812B_ZONES ||
    s.ws2812bLedSize > 64 ||
    s.ws2812bLedSize % WS2812B_ZONES !== 0
  ) {
    issues.push({
      field: 'ws2812bLedSize',
      message: `WS2812B LED count must be an even number between ${WS2812B_ZONES} and 64.`,
    });
  }

  if (!Number.isInteger(s.ledFadeInMs) || s.ledFadeInMs < 0 || s.ledFadeInMs > 2000) {
    issues.push({ field: 'ledFadeInMs', message: 'LED fade-in duration must be between 0 and 2000 ms.' });
  }
  if (!Number.isInteger(s.ledFadeOutMs) || s.ledFadeOutMs < 0 || s.ledFadeOutMs > 2000) {
    issues.push({ field: 'ledFadeOutMs', message: 'LED fade-out duration must be between 0 and 2000 ms.' });
  }

  const trimmedName = s.controllerName.trim();
  if (trimmedName.length > CONTROLLER_NAME_MAX) {
    issues.push({
      field: 'controllerName',
      message: `Controller name must be at most ${CONTROLLER_NAME_MAX} characters.`,
    });
  } else if (!/^[\x20-\x7e]*$/.test(trimmedName)) {
    issues.push({
      field: 'controllerName',
      message: 'Controller name must use standard ASCII characters.',
    });
  }

  return issues;
}

export function getRebootReasons(prev: ControllerSettings, next: ControllerSettings): string[] {
  const reasons: string[] = [];
  if (prev.defaultMode !== next.defaultMode) reasons.push('USB output mode');
  if (prev.encDebounce !== next.encDebounce) reasons.push('encoder PIO debounce');
  if (prev.ledGameProfile !== next.ledGameProfile) reasons.push('Simulator LED game profile labels');
  if (prev.controllerName.trim() !== next.controllerName.trim()) reasons.push('USB controller name');
  return reasons;
}

export function exportSettingsJson(s: ControllerSettings): string {
  return JSON.stringify(
    {
      board: BOARD_REV_A_NAME,
      schemaVersion: SETTINGS_VERSION,
      settings: s,
    },
    null,
    2,
  );
}

export function parseSettingsJson(text: string): ControllerSettings {
  const parsed = JSON.parse(text) as { settings?: Partial<ControllerSettings> } & Partial<ControllerSettings>;
  const raw = parsed.settings ?? parsed;
  const base = createDefaultSettings();

  const merged: ControllerSettings = {
    defaultMode: raw.defaultMode === 1 ? 1 : 0,
    debounceMode: (raw.debounceMode === 1 || raw.debounceMode === 2 ? raw.debounceMode : 0) as DebounceMode,
    ledMode: (raw.ledMode === 1 || raw.ledMode === 2 ? raw.ledMode : 0) as LedMode,
    ledGameProfile: (
      raw.ledGameProfile === 1 || raw.ledGameProfile === 2 || raw.ledGameProfile === 3
        ? raw.ledGameProfile
        : 0
    ) as LedGameProfile,
    bootOverrides: typeof raw.bootOverrides === 'boolean' ? raw.bootOverrides : base.bootOverrides,
    activityLedEnabled: typeof raw.activityLedEnabled === 'boolean' ? raw.activityLedEnabled : base.activityLedEnabled,
    rgbEnabled: typeof raw.rgbEnabled === 'boolean' ? raw.rgbEnabled : base.rgbEnabled,
    rgbMode: (raw.rgbMode === 1 || raw.rgbMode === 2 ? raw.rgbMode : 0) as RgbMode,
    encDebounce: typeof raw.encDebounce === 'boolean' ? raw.encDebounce : base.encDebounce,
    encRev: Array.isArray(raw.encRev) && raw.encRev.length === ENC_COUNT
      ? [Boolean(raw.encRev[0]), Boolean(raw.encRev[1])]
      : base.encRev,
    mouseSens: typeof raw.mouseSens === 'number' ? raw.mouseSens : base.mouseSens,
    reactiveTimeoutUs: typeof raw.reactiveTimeoutUs === 'number' ? raw.reactiveTimeoutUs : base.reactiveTimeoutUs,
    activityTimeoutUs: typeof raw.activityTimeoutUs === 'number' ? raw.activityTimeoutUs : base.activityTimeoutUs,
    encPpr: typeof raw.encPpr === 'number' ? raw.encPpr : base.encPpr,
    encDivider: typeof raw.encDivider === 'number' ? raw.encDivider : base.encDivider,
    ws2812bLedSize: typeof raw.ws2812bLedSize === 'number' ? raw.ws2812bLedSize : base.ws2812bLedSize,
    ledFadeEnabled: typeof raw.ledFadeEnabled === 'boolean' ? raw.ledFadeEnabled : base.ledFadeEnabled,
    ledFadeInMs: typeof raw.ledFadeInMs === 'number' ? raw.ledFadeInMs : base.ledFadeInMs,
    ledFadeOutMs: typeof raw.ledFadeOutMs === 'number' ? raw.ledFadeOutMs : base.ledFadeOutMs,
    swKeycode: Array.isArray(raw.swKeycode) && raw.swKeycode.length === SW_COUNT
      ? raw.swKeycode.map(Number)
      : base.swKeycode,
    swDebounceUs: Array.isArray(raw.swDebounceUs) && raw.swDebounceUs.length === SW_COUNT
      ? raw.swDebounceUs.map(Number)
      : base.swDebounceUs,
    controllerName: typeof raw.controllerName === 'string' ? raw.controllerName.trim().slice(0, CONTROLLER_NAME_MAX) : base.controllerName,
  };

  const issues = validateSettings(merged);
  if (issues.length > 0) {
    throw new Error(issues[0].message);
  }
  return merged;
}
