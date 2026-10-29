import { describe, expect, it } from "vite-plus/test";

import { keyboardLayoutSuggestion } from "./keyboardLayout";

describe("keyboardLayoutSuggestion", () => {
  it.each([
    ["german", "generic", "pending", "german"],
    ["german", "generic", "dismissed", "german"],
    ["german", "generic", "resolved", null],
    ["german", "french", "resolved", null],
    ["german", "swedish", "pending", null],
    ["us-dvorak", "generic", "pending", null],
    [null, "generic", "pending", null],
  ] as const)(
    "suggests %s with %s selected and %s prompt: %s",
    (detected, selected, prompt, expected) => {
      expect(keyboardLayoutSuggestion(detected, selected, prompt)?.id ?? null).toBe(expected);
    },
  );
});
