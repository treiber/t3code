import type { KeyboardLayout } from "@t3tools/shared/keyboardLayout";
import { useEffect } from "react";

import {
  ensureClientSettingsHydrated,
  getClientSettings,
  updateClientSettings,
} from "../hooks/useSettings";
import { detectedKeyboardLayoutAtom, keyboardLayoutSuggestion } from "../lib/keyboardLayout";
import { appAtomRegistry } from "../rpc/atomRegistry";
import { toastManager } from "./ui/toast";

function showKeyboardLayoutSuggestion(layout: KeyboardLayout) {
  let switched = false;
  // Any other close counts as dismissed; Settings keeps offering the switch.
  const recordDismissal = () => {
    if (!switched) void updateClientSettings({ keyboardLayoutPrompt: "dismissed" });
  };
  const id = toastManager.add({
    title: `Your keyboard looks like ${layout.name}.`,
    description: "Use shortcuts for that layout?",
    timeout: 0,
    onClose: recordDismissal,
    actionProps: {
      children: "Switch",
      onClick: () => {
        switched = true;
        void updateClientSettings({ keyboardLayout: layout.id, keyboardLayoutPrompt: "resolved" });
        toastManager.close(id);
      },
    },
    data: {
      actionLayout: "stacked-end",
      secondaryActionProps: { children: "Not now", onClick: () => toastManager.close(id) },
      secondaryActionVariant: "ghost",
    },
  });
}

// Module-level so a remount after first run cannot ask again in the same session.
let shown = false;

/** Asks once, until a layout is chosen, whether to use the detected layout's shortcuts. */
export function KeyboardLayoutSuggestionCoordinator(): null {
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- subscribes to keyboard detection while the main UI is mounted
  useEffect(() => {
    let active = true;
    const unsubscribe = appAtomRegistry.subscribe(
      detectedKeyboardLayoutAtom,
      (detected) => {
        if (detected === null || shown) return;
        ensureClientSettingsHydrated().then(
          () => {
            const settings = getClientSettings();
            if (!active || shown || settings.keyboardLayoutPrompt !== "pending") return;
            const layout = keyboardLayoutSuggestion(
              detected,
              settings.keyboardLayout,
              settings.keyboardLayoutPrompt,
            );
            if (layout === null) return;
            shown = true;
            showKeyboardLayoutSuggestion(layout);
          },
          () => undefined,
        );
      },
      { immediate: true },
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);
  return null;
}
