import type { KeyboardLayoutId, KeyboardLayoutPrompt } from "@t3tools/contracts/settings";
import {
  detectKeyboardLayout,
  getKeyboardLayout,
  type KeyboardLayout,
  type KeyboardLayoutMapLike,
  keyboardLayoutsHaveSameShortcuts,
} from "@t3tools/shared/keyboardLayout";
import { Atom } from "effect/reactivity";

interface NavigatorWithKeyboard extends Navigator {
  readonly keyboard?: { getLayoutMap(): Promise<KeyboardLayoutMapLike> };
}

const MISMATCH_REFRESH_INTERVAL_MS = 1_000;

/** Mirrors the `keyboardLayout` client setting; synced in appInit to avoid an import cycle. */
export const selectedKeyboardLayoutIdAtom = Atom.make<KeyboardLayoutId>("generic").pipe(
  Atom.keepAlive,
  Atom.withLabel("web-selected-keyboard-layout"),
);

/** The layout the system keyboard looks like. Only ever a suggestion; null without the Keyboard API. */
export const detectedKeyboardLayoutAtom = Atom.make((get): KeyboardLayoutId | null => {
  if (typeof navigator === "undefined") return null;
  const keyboard = (navigator as NavigatorWithKeyboard).keyboard;
  if (!keyboard) return null;

  let active = true;
  let reading = false;
  let layoutMap: KeyboardLayoutMapLike | null = null;
  let layout: KeyboardLayoutId | null = null;
  let lastMismatchAt = Number.NEGATIVE_INFINITY;
  const refresh = () => {
    if (reading) return;
    reading = true;
    keyboard
      .getLayoutMap()
      .then((next) => {
        layoutMap = next;
        const detected = detectKeyboardLayout(next, navigator.languages);
        if (!active || detected === layout) return;
        layout = detected;
        get.setSelf(detected);
      })
      .catch(() => undefined)
      .finally(() => {
        reading = false;
      });
  };
  // The input source can change while the window stays focused; a key that disagrees with the map reveals it.
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.isComposing) {
      return;
    }
    const expected = layoutMap?.get(event.code);
    if (expected === undefined || event.key.length !== 1) return;
    if (expected.toLowerCase() === event.key.toLowerCase()) return;
    if (event.timeStamp - lastMismatchAt < MISMATCH_REFRESH_INTERVAL_MS) return;
    lastMismatchAt = event.timeStamp;
    refresh();
  };

  window.addEventListener("focus", refresh);
  window.addEventListener("keydown", onKeyDown, { capture: true, passive: true });
  get.addFinalizer(() => {
    active = false;
    window.removeEventListener("focus", refresh);
    window.removeEventListener("keydown", onKeyDown, { capture: true });
  });
  refresh();
  return null;
}).pipe(Atom.keepAlive, Atom.withLabel("web-detected-keyboard-layout"));

/** The detected layout, until the user picks one, when it would change any shortcut. */
export function keyboardLayoutSuggestion(
  detected: KeyboardLayoutId | null,
  selected: KeyboardLayoutId,
  prompt: KeyboardLayoutPrompt,
): KeyboardLayout | null {
  if (detected === null || prompt === "resolved") return null;
  const layout = getKeyboardLayout(detected);
  return keyboardLayoutsHaveSameShortcuts(layout, getKeyboardLayout(selected)) ? null : layout;
}
