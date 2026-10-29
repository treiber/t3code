import { useAtomValue } from "@effect/atom-react";
import type { KeyboardLayoutId } from "@t3tools/contracts/settings";
import {
  getKeyboardLayout,
  KEYBOARD_LAYOUTS,
  KEYBOARD_ROW_CODES,
  type KeyboardForm,
  type KeyboardLayout,
} from "@t3tools/shared/keyboardLayout";
import { KeyboardIcon, XIcon } from "lucide-react";
import { useId, useState } from "react";

import { updateClientSettings, useClientSettings } from "../../hooks/useSettings";
import { detectedKeyboardLayoutAtom, keyboardLayoutSuggestion } from "../../lib/keyboardLayout";
import { isMacPlatform } from "../../lib/utils";
import { Alert, AlertAction, AlertDescription } from "../ui/alert";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../ui/select";
import {
  hoveredKeyCodesAtom,
  type KeyCodes,
  keyCodeSearchToken,
  recordingKeyCodesAtom,
} from "./KeyboardLayoutSettings.logic";
import { SettingsSection } from "./settingsLayout";
import { searchableSetting } from "./settingsSearch";

const KEYBOARD_LAYOUT_DOCS_URL =
  "https://github.com/pingdotgg/t3code/blob/main/docs/user/keybindings.md#non-us-keyboard-layouts";

const UNIT = 40;
const GAP = 4;

interface DrawnKey {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly code?: string;
  readonly label: string;
}

/** A legend key by code, or a sized key with a fixed label (or the legend of `code`). */
type RowItem = string | { readonly width: number; readonly code?: string; readonly label?: string };

const wide = (width: number, label = "", code?: string) => ({
  width,
  label,
  ...(code === undefined ? {} : { code }),
});

function keyRow(y: number, items: ReadonlyArray<RowItem>, layout: KeyboardLayout): DrawnKey[] {
  let x = 0;
  return items.map((item) => {
    const { width, code, label } = typeof item === "string" ? { width: 1, code: item } : item;
    const key = {
      x,
      y,
      width,
      ...(code === undefined ? {} : { code }),
      label: label ?? legendLabel(layout.legends[code ?? ""] ?? ""),
    };
    x += width;
    return key;
  });
}

function legendLabel(legend: string): string {
  const upper = legend.toUpperCase();
  return upper.length === 1 ? upper : legend;
}

const BOTTOM_ROWS: Record<"mac" | "pc", ReadonlyArray<RowItem>> = {
  mac: [
    wide(1.25, "⌃", "ControlLeft"),
    wide(1.25, "⌥", "AltLeft"),
    wide(1.5, "⌘", "MetaLeft"),
    wide(8.25, "", "Space"),
    wide(1.5, "⌘", "MetaRight"),
    wide(1.25, "⌥", "AltRight"),
  ],
  pc: [
    wide(1.5, "Ctrl", "ControlLeft"),
    wide(1.25, "Win", "MetaLeft"),
    wide(1.5, "Alt", "AltLeft"),
    wide(7.75, "", "Space"),
    wide(1.5, "Alt", "AltRight"),
    wide(1.5, "Ctrl", "ControlRight"),
  ],
};

// Widths in key units; every row spans 15. ISO and JIS leave room for the two-row Enter key.
function drawnKeys(layout: KeyboardLayout, mac: boolean): DrawnKey[] {
  const [numbers = [], top = [], home = [], bottom = []] = KEYBOARD_ROW_CODES[layout.form];
  const rows: Record<KeyboardForm, ReadonlyArray<ReadonlyArray<RowItem>>> = {
    ansi: [
      [...numbers, wide(2, "⌫", "Backspace")],
      [wide(1.5, "⇥", "Tab"), ...top.slice(0, -1), { width: 1.5, code: "Backslash" }],
      [wide(1.75, "⇪", "CapsLock"), ...home, wide(2.25, "↩", "Enter")],
      [wide(2.25, "⇧", "ShiftLeft"), ...bottom, wide(2.75, "⇧", "ShiftRight")],
    ],
    iso: [
      [...numbers, wide(2, "⌫", "Backspace")],
      [wide(1.5, "⇥", "Tab"), ...top],
      [wide(1.75, "⇪", "CapsLock"), ...home],
      [wide(1.25, "⇧", "ShiftLeft"), ...bottom, wide(2.75, "⇧", "ShiftRight")],
    ],
    jis: [
      [wide(1), ...numbers, wide(1, "⌫", "Backspace")],
      [wide(1.5, "⇥", "Tab"), ...top],
      [wide(1.75, "⇪", "CapsLock"), ...home],
      [wide(2.25, "⇧", "ShiftLeft"), ...bottom, wide(1.75, "⇧", "ShiftRight")],
    ],
  };
  return [...rows[layout.form], BOTTOM_ROWS[mac ? "mac" : "pc"]].flatMap((items, row) =>
    keyRow(row, items, layout),
  );
}

const KEY_SHAPE = "fill-transparent stroke-border stroke-1";
const HIGHLIGHTED_KEY_SHAPE = "fill-primary/15 stroke-primary stroke-1";

function KeyboardDrawing({
  layout,
  mac,
  highlight,
  onKeyClick,
}: {
  layout: KeyboardLayout;
  mac: boolean;
  highlight: KeyCodes;
  onKeyClick: (code: string) => void;
}) {
  const inset = GAP / 2;
  const highlighted = new Set(highlight);
  const isoEnter = layout.form !== "ansi";
  const keyProps = (code: string | undefined) => {
    const clickable = code !== undefined && keyCodeSearchToken(code, layout, mac) !== null;
    return {
      className: clickable ? "cursor-pointer" : undefined,
      onClick: clickable ? () => onKeyClick(code) : undefined,
    };
  };
  return (
    <svg
      role="img"
      aria-label={`${layout.name} keyboard layout`}
      viewBox={`0 0 ${15 * UNIT} ${5 * UNIT}`}
      className="w-full max-w-md cursor-default text-muted-foreground select-none"
    >
      {drawnKeys(layout, mac).map((key) => (
        <g key={`${key.y}-${key.x}`} {...keyProps(key.code)}>
          <rect
            x={key.x * UNIT + inset}
            y={key.y * UNIT + inset}
            width={key.width * UNIT - GAP}
            height={UNIT - GAP}
            rx={5}
            className={
              key.code !== undefined && highlighted.has(key.code)
                ? HIGHLIGHTED_KEY_SHAPE
                : KEY_SHAPE
            }
          />
          <text
            x={(key.x + key.width / 2) * UNIT}
            y={(key.y + 0.5) * UNIT}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={key.label.length > 1 ? 11 : 14}
            className={
              key.code !== undefined && highlighted.has(key.code)
                ? "fill-foreground"
                : "fill-current"
            }
          >
            {key.label}
          </text>
        </g>
      ))}
      {isoEnter ? (
        <g {...keyProps("Enter")}>
          <path
            d={`M${13.5 * UNIT + inset} ${UNIT + inset}H${15 * UNIT - inset}V${3 * UNIT - inset}H${13.75 * UNIT + inset}V${2 * UNIT - inset}H${13.5 * UNIT + inset}Z`}
            strokeLinejoin="round"
            className={highlighted.has("Enter") ? HIGHLIGHTED_KEY_SHAPE : KEY_SHAPE}
          />
          <text
            x={14.375 * UNIT}
            y={2 * UNIT}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={14}
            className={highlighted.has("Enter") ? "fill-foreground" : "fill-current"}
          >
            ↩
          </text>
        </g>
      ) : null}
    </svg>
  );
}

/** Figma-style layout picker: shortcuts follow the chosen layout, never the live input source. */
export function KeyboardLayoutSettings({
  searchHighlight,
  onSearchKey,
}: {
  /** Keys the keybinding search points at, shown when no row is hovered or recording. */
  searchHighlight: KeyCodes;
  onSearchKey: (query: string) => void;
}) {
  const mac = isMacPlatform(navigator.platform);
  const recordingHighlight = useAtomValue(recordingKeyCodesAtom);
  const hoveredHighlight = useAtomValue(hoveredKeyCodesAtom);
  const selectedId = useClientSettings((settings) => settings.keyboardLayout);
  const prompt = useClientSettings((settings) => settings.keyboardLayoutPrompt);
  const detectedId = useAtomValue(detectedKeyboardLayoutAtom);
  const [previewId, setPreviewId] = useState<KeyboardLayoutId | null>(null);
  const labelId = useId();
  const selected = getKeyboardLayout(selectedId);
  const suggestion = keyboardLayoutSuggestion(detectedId, selectedId, prompt);
  const selectLayout = (id: KeyboardLayoutId) => {
    void updateClientSettings({ keyboardLayout: id, keyboardLayoutPrompt: "resolved" });
  };

  return (
    <SettingsSection {...searchableSetting("keyboard-layout")} hideTitle>
      {suggestion ? (
        <div className="px-3 pt-4 sm:px-4">
          <Alert variant="info" role="note">
            <KeyboardIcon aria-hidden />
            <AlertDescription>Your system keyboard looks like {suggestion.name}.</AlertDescription>
            <AlertAction className="items-center">
              <Button size="sm" variant="outline" onClick={() => selectLayout(suggestion.id)}>
                Use {suggestion.name}
              </Button>
              <Button
                aria-label="Dismiss keyboard layout suggestion"
                size="icon-xs"
                variant="ghost-muted"
                onClick={() => void updateClientSettings({ keyboardLayoutPrompt: "resolved" })}
              >
                <XIcon />
              </Button>
            </AlertAction>
          </Alert>
        </div>
      ) : null}
      <div className="flex flex-col gap-4 px-3 py-4 sm:px-4 lg:flex-row lg:items-start lg:justify-between lg:gap-8">
        <div className="flex min-w-0 flex-col gap-3 lg:max-w-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span id={labelId} className="text-sm font-medium text-foreground">
              Keyboard layout
            </span>
            <Select
              value={selectedId}
              onValueChange={(value) => {
                const layout = KEYBOARD_LAYOUTS.find((candidate) => candidate.id === value);
                if (layout) selectLayout(layout.id);
              }}
              onOpenChange={(open) => {
                if (!open) setPreviewId(null);
              }}
            >
              <SelectTrigger size="sm" className="w-56 min-w-0" aria-labelledby={labelId}>
                <SelectValue>{selected.name}</SelectValue>
              </SelectTrigger>
              <SelectPopup align="start" alignItemWithTrigger={false}>
                {KEYBOARD_LAYOUTS.map((layout) => (
                  <SelectItem
                    key={layout.id}
                    value={layout.id}
                    onFocus={() => setPreviewId(layout.id)}
                    onMouseEnter={() => setPreviewId(layout.id)}
                  >
                    <span className="flex min-w-0 items-center justify-between gap-3">
                      <span className="min-w-0 truncate">{layout.name}</span>
                      {layout.id === detectedId ? (
                        <Badge variant="outline" size="sm">
                          Detected
                        </Badge>
                      ) : null}
                    </span>
                  </SelectItem>
                ))}
              </SelectPopup>
            </Select>
          </div>
          <p className="text-xs text-muted-foreground">
            Shortcuts won't change automatically if you change your system keyboard layout.{" "}
            <a
              href={KEYBOARD_LAYOUT_DOCS_URL}
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-2 hover:text-foreground"
            >
              Learn more
            </a>
          </p>
        </div>
        <KeyboardDrawing
          layout={getKeyboardLayout(previewId ?? selected.id)}
          mac={mac}
          highlight={recordingHighlight ?? hoveredHighlight ?? searchHighlight}
          onKeyClick={(code) => {
            const query = keyCodeSearchToken(code, selected, mac);
            if (query !== null) onSearchKey(query);
          }}
        />
      </div>
    </SettingsSection>
  );
}
