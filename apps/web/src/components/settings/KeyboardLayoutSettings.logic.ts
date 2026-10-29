import type { KeybindingShortcut } from "@t3tools/contracts";
import {
  keyCodeForKey,
  type KeyboardLayout,
  shortcutKeyCode,
} from "@t3tools/shared/keyboardLayout";
import { Atom } from "effect/reactivity";

export type KeyCodes = ReadonlyArray<string>;

/** Keys of the hovered keybinding row; null when no row is hovered. */
export const hoveredKeyCodesAtom = Atom.make<KeyCodes | null>(null).pipe(
  Atom.withLabel("settings-keyboard-hovered-keys"),
);

/** Keys held while recording a shortcut; null when not recording. */
export const recordingKeyCodesAtom = Atom.make<KeyCodes | null>(null).pipe(
  Atom.withLabel("settings-keyboard-recording-keys"),
);

const MODIFIER_CODES = {
  meta: ["MetaLeft", "MetaRight"],
  ctrl: ["ControlLeft", "ControlRight"],
  alt: ["AltLeft", "AltRight"],
  shift: ["ShiftLeft", "ShiftRight"],
} as const;

const NAMED_TOKENS: Readonly<Record<string, string>> = {
  Space: "space",
  Enter: "enter",
  Backspace: "backspace",
  Tab: "tab",
};

const NAMED_KEYS = new Set(Object.values(NAMED_TOKENS));

function modifierCodes(modifiers: {
  meta: boolean;
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
}): string[] {
  return (Object.keys(MODIFIER_CODES) as Array<keyof typeof MODIFIER_CODES>).flatMap((name) =>
    modifiers[name] ? MODIFIER_CODES[name] : [],
  );
}

export function shortcutKeyCodes(
  shortcut: KeybindingShortcut,
  layout: KeyboardLayout,
  mac: boolean,
): KeyCodes {
  const code = shortcutKeyCode(shortcut, layout);
  return [
    ...modifierCodes({
      meta: shortcut.metaKey || (shortcut.modKey && mac),
      ctrl: shortcut.ctrlKey || (shortcut.modKey && !mac),
      alt: shortcut.altKey,
      shift: shortcut.shiftKey,
    }),
    ...(code === null ? [] : [code]),
  ];
}

const ALL_MODIFIER_CODES = new Set<string>(Object.values(MODIFIER_CODES).flat());

export function eventKeyCodes(
  event: Pick<KeyboardEvent, "code" | "metaKey" | "ctrlKey" | "altKey" | "shiftKey">,
): KeyCodes {
  return [
    ...modifierCodes({
      meta: event.metaKey,
      ctrl: event.ctrlKey,
      alt: event.altKey,
      shift: event.shiftKey,
    }),
    ...(event.code && !ALL_MODIFIER_CODES.has(event.code) ? [event.code] : []),
  ];
}

/** The search query a click on a drawn key enters, in keybindings.json's own tokens. */
export function keyCodeSearchToken(
  code: string,
  layout: KeyboardLayout,
  mac: boolean,
): string | null {
  if (code.startsWith("Meta")) return mac ? "mod" : "meta";
  if (code.startsWith("Control")) return mac ? "ctrl" : "mod";
  if (code.startsWith("Alt")) return "alt";
  if (code.startsWith("Shift")) return "shift";
  return NAMED_TOKENS[code] ?? layout.legends[code] ?? null;
}

/** The keys a key-shaped search names: one character, a modifier, or a named key. */
export function searchKeyCodes(query: string, layout: KeyboardLayout, mac: boolean): KeyCodes {
  const token = query.trim().toLowerCase();
  switch (token) {
    case "mod":
      return mac ? MODIFIER_CODES.meta : MODIFIER_CODES.ctrl;
    case "meta":
    case "ctrl":
    case "alt":
    case "shift":
      return MODIFIER_CODES[token];
  }
  if (token.length !== 1 && !NAMED_KEYS.has(token)) return [];
  const code = keyCodeForKey(token, layout);
  return code === null ? [] : [code];
}
