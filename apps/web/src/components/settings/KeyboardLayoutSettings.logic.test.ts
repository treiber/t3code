import { parseKeybindingShortcut } from "@t3tools/shared/keybindings";
import { getKeyboardLayout } from "@t3tools/shared/keyboardLayout";
import { assert, describe, expect, it } from "vite-plus/test";

import {
  eventKeyCodes,
  keyCodeSearchToken,
  searchKeyCodes,
  shortcutKeyCodes,
} from "./KeyboardLayoutSettings.logic";

const german = getKeyboardLayout("german");

describe("KeyboardLayoutSettings.logic", () => {
  it("highlights the keys a shortcut is pressed on", () => {
    const back = parseKeybindingShortcut("mod+shift+[");
    assert(back);
    expect(shortcutKeyCodes(back, german, true)).toEqual([
      "MetaLeft",
      "MetaRight",
      "ShiftLeft",
      "ShiftRight",
      "Semicolon",
    ]);
    expect(shortcutKeyCodes(back, german, false)).toContain("ControlLeft");
  });

  it("highlights held keys without repeating a modifier's own code", () => {
    expect(
      eventKeyCodes({
        code: "MetaLeft",
        metaKey: true,
        ctrlKey: false,
        altKey: false,
        shiftKey: false,
      }),
    ).toEqual(["MetaLeft", "MetaRight"]);
    expect(
      eventKeyCodes({
        code: "KeyY",
        metaKey: true,
        ctrlKey: false,
        altKey: false,
        shiftKey: false,
      }),
    ).toEqual(["MetaLeft", "MetaRight", "KeyY"]);
  });

  it.each([
    ["Semicolon", "ö"],
    ["KeyY", "z"],
    ["MetaLeft", "mod"],
    ["ShiftRight", "shift"],
    ["Enter", "enter"],
    ["CapsLock", null],
  ] as const)("searches a click on %s as %s, and highlights it back", (code, query) => {
    expect(keyCodeSearchToken(code, german, true)).toBe(query);
    if (query !== null) expect(searchKeyCodes(query, german, true)).toContain(code);
  });

  it("highlights nothing for a text search", () => {
    expect(searchKeyCodes("new", german, true)).toEqual([]);
    expect(searchKeyCodes("", german, true)).toEqual([]);
  });
});
