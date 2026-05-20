"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import type { TreeNode } from "@/lib/outliner/tree";
import { sanitizeContentHtml } from "@/lib/outliner/sanitize";
import { decorateContent } from "@/lib/outliner/tags";
import type { OutlineCommands } from "./use-outline-commands";

interface FocusReq {
  id: string;
  target: "content" | "note";
  caret: "start" | "end" | number;
}

export function NoteEditor({
  node,
  renderingForId,
  cmds,
  focusRequest,
  clearFocusRequest,
  moveFocusOut,
}: {
  node: TreeNode;
  renderingForId: string;
  cmds: OutlineCommands;
  focusRequest: FocusReq | null;
  clearFocusRequest: () => void;
  moveFocusOut: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef(node.note ?? "");

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (document.activeElement === el) return;
    const html = decorateContent(node.note ?? "");
    if (el.innerHTML !== html) el.innerHTML = html;
    last.current = node.note ?? "";
  }, [node.note]);

  useEffect(() => {
    if (!focusRequest || focusRequest.id !== renderingForId) return;
    const el = ref.current;
    if (!el) return;
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(focusRequest.caret !== "start");
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    clearFocusRequest();
  }, [focusRequest, renderingForId, clearFocusRequest]);

  function flush() {
    const el = ref.current;
    if (!el) return;
    const html = sanitizeContentHtml(el.innerHTML);
    if (html !== last.current) {
      cmds.setNote(node.id, html);
      last.current = html;
    }
  }

  return (
    <div
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      className="bl-note"
      data-placeholder="Note…"
      onBlur={flush}
      onInput={flush}
      onKeyDown={(e) => {
        const mod = e.metaKey || e.ctrlKey;
        if (e.key === "Escape" || (e.key === "Enter" && mod)) {
          e.preventDefault();
          flush();
          moveFocusOut();
        }
        if (mod && e.key.toLowerCase() === "b") {
          e.preventDefault();
          document.execCommand("bold");
          flush();
        }
        if (mod && e.key.toLowerCase() === "i") {
          e.preventDefault();
          document.execCommand("italic");
          flush();
        }
      }}
    />
  );
}
