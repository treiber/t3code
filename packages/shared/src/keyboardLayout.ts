import {
  KeyboardLayoutId,
  type KeybindingShortcut,
  type ResolvedKeybindingsConfig,
} from "@t3tools/contracts";

import { EVENT_CODE_SHORTCUT_KEYS } from "./keybindings.ts";

export type KeyboardForm = "ansi" | "iso" | "jis";

export interface KeyboardLayoutMapLike {
  get(code: string): string | undefined;
}

export interface KeyboardLayout {
  readonly id: KeyboardLayoutId;
  readonly name: string;
  /** BCP 47 tags (lowercase) that break fingerprint ties, matched by prefix. */
  readonly languages: ReadonlyArray<string>;
  readonly form: KeyboardForm;
  /** Unshifted legend per `KeyboardEvent.code` for every key in `KEYBOARD_ROW_CODES[form]`. */
  readonly legends: Readonly<Record<string, string>>;
  /** Unmodified `KeyboardEvent.code` → character facts that identify the layout; empty is never detected. */
  readonly fingerprint: Readonly<Record<string, string>>;
  /** US shortcut character → `KeyboardEvent.code` its Command shortcuts move to. */
  readonly remap: Readonly<Record<string, string>>;
}

export interface LocalizedKeybindingShortcut extends KeybindingShortcut {
  readonly keyLabel?: string;
}

const DIGIT_CODES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((digit) => `Digit${digit}`);
const letterCodes = (letters: string) => Array.from(letters, (letter) => `Key${letter}`);
const TOP_LETTERS = [...letterCodes("QWERTYUIOP"), "BracketLeft", "BracketRight"];
const HOME_LETTERS = [...letterCodes("ASDFGHJKL"), "Semicolon", "Quote"];
const BOTTOM_LETTERS = [...letterCodes("ZXCVBNM"), "Comma", "Period", "Slash"];

/** The four legend rows of the alphanumeric block, left to right, per physical form. */
export const KEYBOARD_ROW_CODES: Readonly<
  Record<KeyboardForm, ReadonlyArray<ReadonlyArray<string>>>
> = {
  ansi: [
    ["Backquote", ...DIGIT_CODES, "Minus", "Equal"],
    [...TOP_LETTERS, "Backslash"],
    HOME_LETTERS,
    BOTTOM_LETTERS,
  ],
  iso: [
    ["Backquote", ...DIGIT_CODES, "Minus", "Equal"],
    TOP_LETTERS,
    [...HOME_LETTERS, "Backslash"],
    ["IntlBackslash", ...BOTTOM_LETTERS],
  ],
  jis: [
    [...DIGIT_CODES, "Minus", "Equal", "IntlYen"],
    TOP_LETTERS,
    [...HOME_LETTERS, "Backslash"],
    [...BOTTOM_LETTERS, "IntlRo"],
  ],
};

const US_ROWS = ["`1234567890-=", "qwertyuiop[]\\", "asdfghjkl;'", "zxcvbnm,./"] as const;
const SEMICOLON_QUOTE = { "[": "Semicolon", "]": "Quote" };
const SEMICOLON_BACKSLASH = { "[": "Semicolon", "]": "Backslash" };

interface KeyboardLayoutDefinition {
  readonly name: string;
  readonly languages: ReadonlyArray<string>;
  readonly form: KeyboardForm;
  readonly rows: readonly [string, string, string, string];
  readonly fingerprint?: Readonly<Record<string, string>>;
  readonly remap?: Readonly<Record<string, string>>;
}

// Remaps follow Figma's "Select keyboard layout" tables; legends follow each OS's default layout.
const DEFINITIONS: Record<KeyboardLayoutId, KeyboardLayoutDefinition> = {
  chinese: { name: "Chinese", languages: ["zh"], form: "ansi", rows: US_ROWS },
  danish: {
    name: "Danish",
    languages: ["da"],
    form: "iso",
    rows: ["½1234567890+´", "qwertyuiopå¨", "asdfghjklæø'", "<zxcvbnm,.-"],
    fingerprint: { BracketLeft: "å", Semicolon: "æ", Quote: "ø" },
    remap: SEMICOLON_QUOTE,
  },
  finnish: {
    name: "Finnish",
    languages: ["fi"],
    form: "iso",
    rows: ["§1234567890+´", "qwertyuiopå¨", "asdfghjklöä'", "<zxcvbnm,.-"],
    fingerprint: { BracketLeft: "å", Semicolon: "ö", Quote: "ä" },
    remap: SEMICOLON_QUOTE,
  },
  french: {
    name: "French AZERTY",
    languages: ["fr"],
    form: "iso",
    rows: ["@&é\"'(§è!çà)-", "azertyuiop^$", "qsdfghjklmù`", "<wxcvbn,;:="],
    fingerprint: { KeyQ: "a", Semicolon: "m", Quote: "ù" },
    remap: { "[": "BracketLeft", "]": "BracketRight" },
  },
  german: {
    name: "German QWERTZ",
    languages: ["de"],
    form: "iso",
    rows: ["^1234567890ß´", "qwertzuiopü+", "asdfghjklöä#", "<yxcvbnm,.-"],
    fingerprint: { KeyZ: "y", Minus: "ß", Semicolon: "ö", Quote: "ä" },
    remap: SEMICOLON_QUOTE,
  },
  italian: {
    name: "Italian",
    languages: ["it"],
    form: "iso",
    rows: ["\\1234567890'ì", "qwertyuiopè+", "asdfghjklòàù", "<zxcvbnm,.-"],
    fingerprint: { BracketLeft: "è", Semicolon: "ò", Quote: "à" },
    remap: SEMICOLON_QUOTE,
  },
  japanese: {
    name: "Japanese (Kana)",
    languages: ["ja"],
    form: "jis",
    rows: ["1234567890-^¥", "qwertyuiop@[", "asdfghjkl;:]", "zxcvbnm,./_"],
    fingerprint: { BracketLeft: "@", Quote: ":" },
  },
  korean: {
    name: "Korean",
    languages: ["ko"],
    form: "ansi",
    rows: ["₩1234567890-=", "qwertyuiop[]\\", "asdfghjkl;'", "zxcvbnm,./"],
  },
  norwegian: {
    name: "Norwegian",
    languages: ["nb", "nn", "no"],
    form: "iso",
    rows: ["|1234567890+\\", "qwertyuiopå¨", "asdfghjkløæ'", "<zxcvbnm,.-"],
    fingerprint: { BracketLeft: "å", Semicolon: "ø", Quote: "æ" },
    remap: SEMICOLON_QUOTE,
  },
  portuguese: {
    name: "Portuguese",
    languages: ["pt"],
    form: "iso",
    rows: ["\\1234567890'«", "qwertyuiop+´", "asdfghjklçº~", "<zxcvbnm,.-"],
    fingerprint: { Semicolon: "ç", Quote: "º" },
    remap: SEMICOLON_BACKSLASH,
  },
  spanish: {
    name: "Spanish",
    languages: ["es"],
    form: "iso",
    rows: ["º1234567890'¡", "qwertyuiop`+", "asdfghjklñ´ç", "<zxcvbnm,.-"],
    fingerprint: { Semicolon: "ñ", Backslash: "ç" },
    remap: SEMICOLON_BACKSLASH,
  },
  "spanish-latin-america": {
    name: "Spanish (Latin America)",
    languages: ["es-419", "es-mx", "es-ar", "es-co", "es-cl", "es-pe", "es-ve"],
    form: "iso",
    rows: ["|1234567890'¿", "qwertyuiop´+", "asdfghjklñ{}", "<zxcvbnm,.-"],
    fingerprint: { Semicolon: "ñ", Quote: "{" },
    remap: { "[": "Quote", "]": "Backslash" },
  },
  swedish: {
    name: "Swedish",
    languages: ["sv"],
    form: "iso",
    rows: ["§1234567890+´", "qwertyuiopå¨", "asdfghjklöä'", "<zxcvbnm,.-"],
    fingerprint: { BracketLeft: "å", Semicolon: "ö", Quote: "ä" },
    remap: SEMICOLON_QUOTE,
  },
  "uk-mac": {
    name: "U.K. (Mac)",
    languages: [],
    form: "iso",
    rows: ["§1234567890-=", "qwertyuiop[]", "asdfghjkl;'\\", "`zxcvbnm,./"],
  },
  "uk-pc": {
    name: "U.K. (PC)",
    languages: ["en-gb"],
    form: "iso",
    rows: ["`1234567890-=", "qwertyuiop[]", "asdfghjkl;'#", "\\zxcvbnm,./"],
    fingerprint: { Semicolon: ";", Quote: "'", Backslash: "#" },
  },
  "us-dvorak": {
    name: "U.S. Dvorak",
    languages: [],
    form: "ansi",
    rows: ["`1234567890[]", "',.pyfgcrl/=\\", "aoeuidhtns-", ";qjkxbmwvz"],
    fingerprint: { KeyQ: "'", KeyW: ",", Minus: "[" },
  },
  "us-qwerty": { name: "U.S. QWERTY", languages: ["en-us"], form: "ansi", rows: US_ROWS },
  generic: { name: "Generic", languages: [], form: "ansi", rows: US_ROWS },
};

function buildLegends(form: KeyboardForm, rows: ReadonlyArray<string>): Record<string, string> {
  const legends: Record<string, string> = {};
  KEYBOARD_ROW_CODES[form].forEach((codes, rowIndex) => {
    const characters = Array.from(rows[rowIndex] ?? "");
    codes.forEach((code, index) => {
      const character = characters[index];
      if (character !== undefined) legends[code] = character;
    });
  });
  return legends;
}

export const KEYBOARD_LAYOUTS: ReadonlyArray<KeyboardLayout> = KeyboardLayoutId.literals.map(
  (id) => {
    const { rows, fingerprint = {}, remap = {}, ...definition } = DEFINITIONS[id];
    return { id, ...definition, legends: buildLegends(definition.form, rows), fingerprint, remap };
  },
);

const KEYBOARD_LAYOUTS_BY_ID = Object.fromEntries(
  KEYBOARD_LAYOUTS.map((layout) => [layout.id, layout]),
) as Record<KeyboardLayoutId, KeyboardLayout>;

export function getKeyboardLayout(id: KeyboardLayoutId): KeyboardLayout {
  return KEYBOARD_LAYOUTS_BY_ID[id];
}

function languageMatches(language: string, tag: string): boolean {
  const normalized = language.toLowerCase();
  return normalized === tag || normalized.startsWith(`${tag}-`);
}

/** Fingerprint ties (Finnish and Swedish are identical) go to the first preferred language. */
export function detectKeyboardLayout(
  layoutMap: KeyboardLayoutMapLike,
  languages: ReadonlyArray<string> = [],
): KeyboardLayoutId | null {
  const matches = KEYBOARD_LAYOUTS.filter((layout) => {
    const facts = Object.entries(layout.fingerprint);
    return facts.length > 0 && facts.every(([code, key]) => layoutMap.get(code) === key);
  });
  for (const language of languages) {
    const match = matches.find((layout) =>
      layout.languages.some((tag) => languageMatches(language, tag)),
    );
    if (match) return match.id;
  }
  return matches[0]?.id ?? null;
}

const REMAPPABLE_KEYS = ["[", "]"] as const;

/** True when both layouts give every shortcut the same key and label. */
export function keyboardLayoutsHaveSameShortcuts(
  left: KeyboardLayout,
  right: KeyboardLayout,
): boolean {
  return REMAPPABLE_KEYS.every((key) => {
    const leftCode = left.remap[key];
    const rightCode = right.remap[key];
    if (leftCode === undefined || rightCode === undefined) return leftCode === rightCode;
    return leftCode === rightCode && left.legends[leftCode] === right.legends[rightCode];
  });
}

export function localizeKeybindingShortcut(
  shortcut: KeybindingShortcut,
  layout: KeyboardLayout,
): LocalizedKeybindingShortcut {
  const code = layout.remap[shortcut.key];
  if (code === undefined) return shortcut;
  // Like macOS key equivalents, only Command chords move; Option and Control chords keep their physical key.
  if (!(shortcut.modKey || shortcut.metaKey) || shortcut.altKey || shortcut.ctrlKey) {
    return shortcut;
  }
  const key = EVENT_CODE_SHORTCUT_KEYS[code];
  const legend = layout.legends[code];
  if (key === undefined || legend === undefined) return shortcut;
  return { ...shortcut, key, keyLabel: legend.toUpperCase() };
}

export function localizeKeybindings(
  keybindings: ResolvedKeybindingsConfig,
  layout: KeyboardLayout,
): ResolvedKeybindingsConfig {
  let changed = false;
  const localized = keybindings.map((binding) => {
    const shortcut = localizeKeybindingShortcut(binding.shortcut, layout);
    if (shortcut === binding.shortcut) return binding;
    changed = true;
    return { ...binding, shortcut };
  });
  return changed ? localized : keybindings;
}

/** Maps a punctuation legend to the US character the matcher also sees, so `ö` equals `;` on German. */
export function physicalShortcutKey(key: string, layout: KeyboardLayout): string {
  if (/^[a-z]$/.test(key)) return key;
  for (const [code, legend] of Object.entries(layout.legends)) {
    if (legend === key) return EVENT_CODE_SHORTCUT_KEYS[code] ?? key;
  }
  return key;
}

const NAMED_KEY_CODES: Readonly<Record<string, string>> = {
  " ": "Space",
  space: "Space",
  enter: "Enter",
  backspace: "Backspace",
  tab: "Tab",
};
const US_KEY_CODES = new Map(
  Object.entries(EVENT_CODE_SHORTCUT_KEYS).map(([code, key]) => [key, code]),
);

/** The physical key that types `key` unshifted: the layout's legend first, then the US position. */
export function keyCodeForKey(key: string, layout: KeyboardLayout): string | null {
  const named = NAMED_KEY_CODES[key];
  if (named !== undefined) return named;
  for (const [code, legend] of Object.entries(layout.legends)) {
    if (legend === key) return code;
  }
  if (/^[a-z]$/.test(key)) return `Key${key.toUpperCase()}`;
  return US_KEY_CODES.get(key) ?? null;
}

/** The physical key a shortcut is pressed on with the layout, including its remap. */
export function shortcutKeyCode(
  shortcut: KeybindingShortcut,
  layout: KeyboardLayout,
): string | null {
  if (localizeKeybindingShortcut(shortcut, layout) !== shortcut) {
    return layout.remap[shortcut.key] ?? null;
  }
  return keyCodeForKey(shortcut.key, layout);
}
