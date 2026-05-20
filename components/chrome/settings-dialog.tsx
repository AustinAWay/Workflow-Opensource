"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useAppShell } from "./app-shell";
import { acquireProvider } from "@/lib/yjs/provider";
import {
  downloadText,
  exportJson,
  exportOpml,
  exportPlainText,
} from "@/lib/outliner/export";

/**
 * Keyboard shortcut reference + local-only export buttons. The export
 * helpers walk the live Yjs doc and trigger a browser download.
 */

const SHORTCUTS: { keys: string; label: string }[] = [
  { keys: "Tab / Shift+Tab", label: "Indent / outdent" },
  { keys: "Enter", label: "New bullet" },
  { keys: "Shift+Enter", label: "Add / edit note" },
  { keys: "⌘ + Enter", label: "Complete item" },
  { keys: "⌘ + .", label: "Zoom into bullet" },
  { keys: "⌘ + ,", label: "Zoom out" },
  { keys: "⌘ + '", label: "Go home" },
  { keys: "⌘ + ↑ / ↓", label: "Collapse / expand at level" },
  { keys: "⌘ + B / I / U", label: "Bold / italic / underline" },
  { keys: "⌘ + Shift + X", label: "Strikethrough" },
  { keys: "⌘ + Shift + K", label: "Add link" },
  { keys: "⌘ + Shift + D", label: "Duplicate" },
  { keys: "⌘ + Shift + M", label: "Mirror" },
  { keys: "⌘ + Shift + ⌫", label: "Delete bullet" },
  { keys: "Alt + Shift + ↑ / ↓", label: "Move bullet up / down" },
  { keys: "⌘ + K", label: "Jump to bullet" },
  { keys: "/", label: "Open slash command menu" },
  { keys: "Esc", label: "Focus search / clear" },
  { keys: "⌘ + Z / ⌘ + Shift + Z", label: "Undo / redo (structural)" },
];

export function SettingsDialog() {
  const { settingsOpen, setSettingsOpen, docId } = useAppShell();

  const exportAs = (fmt: "text" | "json" | "opml") => {
    const handles = acquireProvider(docId);
    try {
      if (fmt === "text") {
        downloadText(
          "brainlift.txt",
          exportPlainText(handles.doc),
          "text/plain",
        );
      } else if (fmt === "json") {
        downloadText(
          "brainlift.json",
          exportJson(handles.doc),
          "application/json",
        );
      } else {
        downloadText("brainlift.opml", exportOpml(handles.doc), "text/xml");
      }
    } finally {
      handles.release();
    }
  };

  return (
    <Dialog.Root open={settingsOpen} onOpenChange={setSettingsOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/40 z-40" />
        <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-md rounded-lg border bg-popover p-5 shadow-xl max-h-[80vh] overflow-y-auto">
          <div className="flex items-center justify-between mb-3">
            <Dialog.Title className="text-base font-semibold">
              Settings
            </Dialog.Title>
            <Dialog.Close
              className="size-7 rounded hover:bg-accent flex items-center justify-center"
              aria-label="Close"
            >
              <X className="size-4" />
            </Dialog.Close>
          </div>
          <div className="space-y-4">
            <section>
              <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-2">
                Keyboard shortcuts
              </div>
              <div className="rounded-md border divide-y text-sm">
                {SHORTCUTS.map((s) => (
                  <div
                    key={s.keys}
                    className="flex items-center justify-between px-3 py-1.5"
                  >
                    <span>{s.label}</span>
                    <kbd className="font-mono text-xs text-muted-foreground">
                      {s.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </section>
            <section>
              <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-2">
                Export
              </div>
              <div className="flex gap-2 flex-wrap">
                <button
                  onClick={() => exportAs("opml")}
                  className="rounded-md border px-3 py-1.5 text-sm hover:bg-accent"
                >
                  OPML
                </button>
                <button
                  onClick={() => exportAs("text")}
                  className="rounded-md border px-3 py-1.5 text-sm hover:bg-accent"
                >
                  Plain text
                </button>
                <button
                  onClick={() => exportAs("json")}
                  className="rounded-md border px-3 py-1.5 text-sm hover:bg-accent"
                >
                  JSON
                </button>
              </div>
            </section>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
