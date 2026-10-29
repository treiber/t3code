import type { KeyboardLayoutId } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import {
  compileResolvedKeybindingsConfig,
  DEFAULT_RESOLVED_KEYBINDINGS,
  matchesKeybindingShortcut,
  parseKeybindingShortcut,
  type ShortcutEventLike,
} from "./keybindings.ts";
import {
  detectKeyboardLayout,
  getKeyboardLayout,
  KEYBOARD_LAYOUTS,
  KEYBOARD_ROW_CODES,
  keyboardLayoutsHaveSameShortcuts,
  keyCodeForKey,
  localizeKeybindings,
  localizeKeybindingShortcut,
  physicalShortcutKey,
  shortcutKeyCode,
} from "./keyboardLayout.ts";

const CODES = ["KeyQ", "KeyZ", "Minus", "BracketLeft", "Semicolon", "Quote", "Backslash"] as const;

// Unmodified characters per code, in CODES order, as `navigator.keyboard.getLayoutMap()` reports them.
const LAYOUT_MAPS = {
  us: ["q", "z", "-", "[", ";", "'", "\\"],
  german: ["q", "y", "ß", "ü", "ö", "ä", "#"],
  swedish: ["q", "z", "+", "å", "ö", "ä", "'"],
  danish: ["q", "z", "+", "å", "æ", "ø", "'"],
  norwegian: ["q", "z", "+", "å", "ø", "æ", "'"],
  french: ["a", "w", ")", "^", "m", "ù", "`"],
  spanish: ["q", "z", "'", "`", "ñ", "´", "ç"],
  latinAmerican: ["q", "z", "'", "´", "ñ", "{", "}"],
  italian: ["q", "z", "'", "è", "ò", "à", "ù"],
  portuguese: ["q", "z", "'", "+", "ç", "º", "~"],
} as const;

function layoutMap(name: keyof typeof LAYOUT_MAPS) {
  return new Map(CODES.map((code, index) => [code, LAYOUT_MAPS[name][index]]));
}

function shortcut(value: string) {
  const parsed = parseKeybindingShortcut(value);
  if (!parsed) throw new Error(`Invalid shortcut ${value}`);
  return parsed;
}

describe("KEYBOARD_LAYOUTS", () => {
  it("has a legend for every key of each layout's form", () => {
    for (const layout of KEYBOARD_LAYOUTS) {
      const codes = KEYBOARD_ROW_CODES[layout.form].flat();
      expect(Object.keys(layout.legends), layout.id).toEqual(codes);
    }
  });
});

describe("detectKeyboardLayout", () => {
  it.each([
    ["us", [], null],
    ["german", [], "german"],
    ["swedish", ["en-US"], "finnish"],
    ["swedish", ["en-US", "sv-SE", "fi"], "swedish"],
    ["swedish", ["fi-FI"], "finnish"],
    ["danish", [], "danish"],
    ["norwegian", ["da"], "norwegian"],
    ["french", [], "french"],
    ["spanish", [], "spanish"],
    ["latinAmerican", ["es-MX"], "spanish-latin-america"],
    ["italian", [], "italian"],
    ["portuguese", [], "portuguese"],
  ] as const)("detects %s with languages %j as %s", (name, languages, expected) => {
    expect(detectKeyboardLayout(layoutMap(name), languages)).toBe(expected);
  });

  it("returns null for an unknown or partial map", () => {
    expect(detectKeyboardLayout(new Map())).toBeNull();
    expect(detectKeyboardLayout(new Map([["Semicolon", "ö"]]))).toBeNull();
  });
});

describe("localizeKeybindingShortcut", () => {
  it.each([
    ["german", "mod+[", "mod+;", "Ö"],
    ["german", "mod+shift+]", "mod+shift+'", "Ä"],
    ["french", "mod+[", "mod+[", "^"],
    ["french", "mod+shift+]", "mod+shift+]", "$"],
    ["spanish", "mod+]", "mod+\\", "Ç"],
    ["portuguese", "mod+]", "mod+\\", "~"],
    ["danish", "mod+[", "mod+;", "Æ"],
    ["german", "mod+alt+[", "mod+alt+[", undefined],
    ["german", "ctrl+[", "ctrl+[", undefined],
    ["german", "]", "]", undefined],
    ["german", "mod+k", "mod+k", undefined],
    ["generic", "mod+[", "mod+[", undefined],
  ] as const)("on %s maps %s to %s labelled %s", (id, input, key, keyLabel) => {
    const localized = localizeKeybindingShortcut(shortcut(input), getKeyboardLayout(id));
    expect(localized).toEqual(keyLabel ? { ...shortcut(key), keyLabel } : shortcut(key));
  });

  it("returns the same shortcut when nothing changes", () => {
    const unchanged = shortcut("mod+k");
    expect(localizeKeybindingShortcut(unchanged, getKeyboardLayout("german"))).toBe(unchanged);
  });
});

describe("localizeKeybindings", () => {
  it("keeps the array when no rule changes and copies only changed rules", () => {
    const german = getKeyboardLayout("german");
    const plain = compileResolvedKeybindingsConfig([
      { key: "mod+k", command: "commandPalette.toggle" },
    ]);
    expect(localizeKeybindings(plain, german)).toBe(plain);

    const brackets = compileResolvedKeybindingsConfig([
      { key: "mod+k", command: "commandPalette.toggle" },
      { key: "mod+[", command: "navigation.back", when: "!terminalFocus" },
    ]);
    expect(localizeKeybindings(brackets, getKeyboardLayout("generic"))).toBe(brackets);
    const localized = localizeKeybindings(brackets, german);
    expect(localized[0]).toBe(brackets[0]);
    expect(localized[1]).toEqual({
      ...brackets[1],
      shortcut: { ...shortcut("mod+;"), keyLabel: "Ö" },
    });
  });

  function matchingCommands(
    id: KeyboardLayoutId,
    event: Omit<ShortcutEventLike, "metaKey" | "ctrlKey" | "shiftKey" | "altKey"> &
      Partial<ShortcutEventLike>,
    platform = "MacIntel",
  ) {
    const keybindings = localizeKeybindings(DEFAULT_RESOLVED_KEYBINDINGS, getKeyboardLayout(id));
    const fullEvent = { metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...event };
    return keybindings
      .filter((binding) => matchesKeybindingShortcut(fullEvent, binding.shortcut, platform))
      .map((binding) => binding.command);
  }

  it.each([
    ["german", { key: "ö", code: "Semicolon", metaKey: true }, "MacIntel", ["navigation.back"]],
    [
      "german",
      { key: "Ä", code: "Quote", metaKey: true, shiftKey: true },
      "MacIntel",
      ["thread.next"],
    ],
    ["german", { key: "+", code: "BracketRight", metaKey: true }, "MacIntel", ["preview.zoomIn"]],
    [
      "french",
      { key: "*", code: "BracketRight", metaKey: true, shiftKey: true },
      "MacIntel",
      ["thread.next"],
    ],
    [
      "portuguese",
      { key: "Dead", code: "Backslash", metaKey: true },
      "MacIntel",
      ["navigation.forward"],
    ],
    ["german", { key: "ö", code: "Semicolon", ctrlKey: true }, "Win32", ["navigation.back"]],
  ] as const)("on %s matches %j (%s) to %j", (id, event, platform, expected) => {
    expect(matchingCommands(id, event, platform)).toEqual(expected);
  });
});

describe("keyboardLayoutsHaveSameShortcuts", () => {
  it.each([
    ["generic", "us-qwerty", true],
    ["generic", "korean", true],
    ["generic", "us-dvorak", true],
    ["generic", "japanese", true],
    ["finnish", "swedish", true],
    ["generic", "french", false],
    ["german", "danish", false],
  ] as const)("%s and %s: %s", (left, right, expected) => {
    expect(
      keyboardLayoutsHaveSameShortcuts(getKeyboardLayout(left), getKeyboardLayout(right)),
    ).toBe(expected);
  });
});

describe("physicalShortcutKey", () => {
  it.each([
    ["german", "ö", ";"],
    ["german", "ß", "-"],
    ["german", "y", "y"],
    ["french", "&", "1"],
    ["generic", "ö", "ö"],
  ] as const)("on %s maps %s to %s", (id, key, expected) => {
    expect(physicalShortcutKey(key, getKeyboardLayout(id))).toBe(expected);
  });
});

describe("shortcutKeyCode", () => {
  it.each([
    ["german", "mod+[", "Semicolon"],
    ["german", "mod+shift+]", "Quote"],
    ["german", "mod+alt+[", "BracketLeft"],
    ["german", "mod+z", "KeyY"],
    ["german", "mod+ö", "Semicolon"],
    ["german", "mod+-", "Slash"],
    ["french", "mod+]", "BracketRight"],
    ["french", "mod+a", "KeyQ"],
    ["generic", "mod+[", "BracketLeft"],
    ["generic", "mod+enter", "Enter"],
    ["generic", "ctrl+space", "Space"],
    ["generic", "mod+arrowup", null],
  ] as const)("on %s presses %s on %s", (id, value, expected) => {
    expect(shortcutKeyCode(shortcut(value), getKeyboardLayout(id))).toBe(expected);
  });

  it("falls back to the US position for characters the layout has no legend for", () => {
    expect(keyCodeForKey("[", getKeyboardLayout("german"))).toBe("BracketLeft");
  });
});
