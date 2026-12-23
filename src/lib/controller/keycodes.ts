export interface KeycodeOption {
  code: number;
  label: string;
  group: 'Letters' | 'Numbers' | 'Controls' | 'Navigation' | 'Function' | 'Numpad' | 'Modifiers';
}

export const KEYCODE_OPTIONS: KeycodeOption[] = [
  // Letters (USB HID Usage Page 0x07)
  { code: 0x04, label: 'A', group: 'Letters' },
  { code: 0x05, label: 'B', group: 'Letters' },
  { code: 0x06, label: 'C', group: 'Letters' },
  { code: 0x07, label: 'D', group: 'Letters' },
  { code: 0x08, label: 'E', group: 'Letters' },
  { code: 0x09, label: 'F', group: 'Letters' },
  { code: 0x0a, label: 'G', group: 'Letters' },
  { code: 0x0b, label: 'H', group: 'Letters' },
  { code: 0x0c, label: 'I', group: 'Letters' },
  { code: 0x0d, label: 'J', group: 'Letters' },
  { code: 0x0e, label: 'K', group: 'Letters' },
  { code: 0x0f, label: 'L', group: 'Letters' },
  { code: 0x10, label: 'M', group: 'Letters' },
  { code: 0x11, label: 'N', group: 'Letters' },
  { code: 0x12, label: 'O', group: 'Letters' },
  { code: 0x13, label: 'P', group: 'Letters' },
  { code: 0x14, label: 'Q', group: 'Letters' },
  { code: 0x15, label: 'R', group: 'Letters' },
  { code: 0x16, label: 'S', group: 'Letters' },
  { code: 0x17, label: 'T', group: 'Letters' },
  { code: 0x18, label: 'U', group: 'Letters' },
  { code: 0x19, label: 'V', group: 'Letters' },
  { code: 0x1a, label: 'W', group: 'Letters' },
  { code: 0x1b, label: 'X', group: 'Letters' },
  { code: 0x1c, label: 'Y', group: 'Letters' },
  { code: 0x1d, label: 'Z', group: 'Letters' },

  // Numbers
  { code: 0x1e, label: '1', group: 'Numbers' },
  { code: 0x1f, label: '2', group: 'Numbers' },
  { code: 0x20, label: '3', group: 'Numbers' },
  { code: 0x21, label: '4', group: 'Numbers' },
  { code: 0x22, label: '5', group: 'Numbers' },
  { code: 0x23, label: '6', group: 'Numbers' },
  { code: 0x24, label: '7', group: 'Numbers' },
  { code: 0x25, label: '8', group: 'Numbers' },
  { code: 0x26, label: '9', group: 'Numbers' },
  { code: 0x27, label: '0', group: 'Numbers' },

  // Controls & punctuation
  { code: 0x28, label: 'Enter', group: 'Controls' },
  { code: 0x29, label: 'Escape', group: 'Controls' },
  { code: 0x2a, label: 'Backspace', group: 'Controls' },
  { code: 0x2b, label: 'Tab', group: 'Controls' },
  { code: 0x2c, label: 'Space', group: 'Controls' },
  { code: 0x2d, label: '- (Minus)', group: 'Controls' },
  { code: 0x2e, label: '= (Equal)', group: 'Controls' },
  { code: 0x2f, label: '[ (Left Bracket)', group: 'Controls' },
  { code: 0x30, label: '] (Right Bracket)', group: 'Controls' },
  { code: 0x31, label: '\\ (Backslash)', group: 'Controls' },
  { code: 0x33, label: '; (Semicolon)', group: 'Controls' },
  { code: 0x34, label: "' (Quote)", group: 'Controls' },
  { code: 0x35, label: '` (Grave)', group: 'Controls' },
  { code: 0x36, label: ', (Comma)', group: 'Controls' },
  { code: 0x37, label: '. (Period)', group: 'Controls' },
  { code: 0x38, label: '/ (Slash)', group: 'Controls' },
  { code: 0x39, label: 'Caps Lock', group: 'Controls' },

  // Navigation
  { code: 0x49, label: 'Insert', group: 'Navigation' },
  { code: 0x4a, label: 'Home', group: 'Navigation' },
  { code: 0x4b, label: 'Page Up', group: 'Navigation' },
  { code: 0x4c, label: 'Delete', group: 'Navigation' },
  { code: 0x4d, label: 'End', group: 'Navigation' },
  { code: 0x4e, label: 'Page Down', group: 'Navigation' },
  { code: 0x4f, label: 'Right Arrow', group: 'Navigation' },
  { code: 0x50, label: 'Left Arrow', group: 'Navigation' },
  { code: 0x51, label: 'Down Arrow', group: 'Navigation' },
  { code: 0x52, label: 'Up Arrow', group: 'Navigation' },

  // Function keys
  { code: 0x3a, label: 'F1', group: 'Function' },
  { code: 0x3b, label: 'F2', group: 'Function' },
  { code: 0x3c, label: 'F3', group: 'Function' },
  { code: 0x3d, label: 'F4', group: 'Function' },
  { code: 0x3e, label: 'F5', group: 'Function' },
  { code: 0x3f, label: 'F6', group: 'Function' },
  { code: 0x40, label: 'F7', group: 'Function' },
  { code: 0x41, label: 'F8', group: 'Function' },
  { code: 0x42, label: 'F9', group: 'Function' },
  { code: 0x43, label: 'F10', group: 'Function' },
  { code: 0x44, label: 'F11', group: 'Function' },
  { code: 0x45, label: 'F12', group: 'Function' },

  // Numpad
  { code: 0x54, label: 'Numpad /', group: 'Numpad' },
  { code: 0x55, label: 'Numpad *', group: 'Numpad' },
  { code: 0x56, label: 'Numpad -', group: 'Numpad' },
  { code: 0x57, label: 'Numpad +', group: 'Numpad' },
  { code: 0x58, label: 'Numpad Enter', group: 'Numpad' },
  { code: 0x59, label: 'Numpad 1', group: 'Numpad' },
  { code: 0x5a, label: 'Numpad 2', group: 'Numpad' },
  { code: 0x5b, label: 'Numpad 3', group: 'Numpad' },
  { code: 0x5c, label: 'Numpad 4', group: 'Numpad' },
  { code: 0x5d, label: 'Numpad 5', group: 'Numpad' },
  { code: 0x5e, label: 'Numpad 6', group: 'Numpad' },
  { code: 0x5f, label: 'Numpad 7', group: 'Numpad' },
  { code: 0x60, label: 'Numpad 8', group: 'Numpad' },
  { code: 0x61, label: 'Numpad 9', group: 'Numpad' },
  { code: 0x62, label: 'Numpad 0', group: 'Numpad' },
  { code: 0x63, label: 'Numpad .', group: 'Numpad' },

  // Modifiers
  { code: 0xe0, label: 'Left Ctrl', group: 'Modifiers' },
  { code: 0xe1, label: 'Left Shift', group: 'Modifiers' },
  { code: 0xe2, label: 'Left Alt', group: 'Modifiers' },
  { code: 0xe3, label: 'Left Meta', group: 'Modifiers' },
  { code: 0xe4, label: 'Right Ctrl', group: 'Modifiers' },
  { code: 0xe5, label: 'Right Shift', group: 'Modifiers' },
  { code: 0xe6, label: 'Right Alt', group: 'Modifiers' },
  { code: 0xe7, label: 'Right Meta', group: 'Modifiers' },
];

const LABEL_BY_CODE = new Map<number, string>(KEYCODE_OPTIONS.map((k) => [k.code, k.label]));

export const DOM_CODE_TO_HID: Record<string, number> = {
  KeyA: 0x04, KeyB: 0x05, KeyC: 0x06, KeyD: 0x07, KeyE: 0x08, KeyF: 0x09,
  KeyG: 0x0a, KeyH: 0x0b, KeyI: 0x0c, KeyJ: 0x0d, KeyK: 0x0e, KeyL: 0x0f,
  KeyM: 0x10, KeyN: 0x11, KeyO: 0x12, KeyP: 0x13, KeyQ: 0x14, KeyR: 0x15,
  KeyS: 0x16, KeyT: 0x17, KeyU: 0x18, KeyV: 0x19, KeyW: 0x1a, KeyX: 0x1b,
  KeyY: 0x1c, KeyZ: 0x1d,
  Digit1: 0x1e, Digit2: 0x1f, Digit3: 0x20, Digit4: 0x21, Digit5: 0x22,
  Digit6: 0x23, Digit7: 0x24, Digit8: 0x25, Digit9: 0x26, Digit0: 0x27,
  Enter: 0x28, Escape: 0x29, Backspace: 0x2a, Tab: 0x2b, Space: 0x2c,
  Minus: 0x2d, Equal: 0x2e, BracketLeft: 0x2f, BracketRight: 0x30,
  Backslash: 0x31, Semicolon: 0x33, Quote: 0x34, Backquote: 0x35,
  Comma: 0x36, Period: 0x37, Slash: 0x38, CapsLock: 0x39,
  F1: 0x3a, F2: 0x3b, F3: 0x3c, F4: 0x3d, F5: 0x3e, F6: 0x3f,
  F7: 0x40, F8: 0x41, F9: 0x42, F10: 0x43, F11: 0x44, F12: 0x45,
  Insert: 0x49, Home: 0x4a, PageUp: 0x4b, Delete: 0x4c, End: 0x4d, PageDown: 0x4e,
  ArrowRight: 0x4f, ArrowLeft: 0x50, ArrowDown: 0x51, ArrowUp: 0x52,
  NumpadDivide: 0x54, NumpadMultiply: 0x55, NumpadSubtract: 0x56,
  NumpadAdd: 0x57, NumpadEnter: 0x58,
  Numpad1: 0x59, Numpad2: 0x5a, Numpad3: 0x5b, Numpad4: 0x5c, Numpad5: 0x5d,
  Numpad6: 0x5e, Numpad7: 0x5f, Numpad8: 0x60, Numpad9: 0x61, Numpad0: 0x62,
  NumpadDecimal: 0x63,
  ControlLeft: 0xe0, ShiftLeft: 0xe1, AltLeft: 0xe2, MetaLeft: 0xe3,
  ControlRight: 0xe4, ShiftRight: 0xe5, AltRight: 0xe6, MetaRight: 0xe7,
};

export function keycodeLabel(code: number): string {
  return LABEL_BY_CODE.get(code) ?? `0x${code.toString(16).toUpperCase().padStart(2, '0')}`;
}
