"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { sanitizeContentHtml } from "@/lib/outliner/sanitize";
import { decorateContent } from "@/lib/outliner/tags";
import type { TreeNode } from "@/lib/outliner/tree";
import type { OutlineCommands } from "./use-outline-commands";

interface FocusReq {
  id: string;
  target: "content" | "note";
  caret: "start" | "end" | number;
}

interface Props {
  node: TreeNode;
  renderingForId: string;
  isMirror?: boolean;
  cmds: OutlineCommands;
  focusRequest: FocusReq | null;
  clearFocusRequest: () => void;
  setFocused: (v: boolean) => void;
  moveFocus: (dir: -1 | 1) => boolean;
  onEnterCreateSibling: (
    splitAfterHtml: string | null,
    splitBeforeHtml: string | null,
  ) => void;
  onIndent: () => void;
  onOutdent: () => void;
  onShiftEnter: () => void;
  onComplete: () => void;
  onZoom: () => void;
  onDelete: () => void;
  onMergeUp: () => void;
  onDuplicate: () => void;
  onMirror: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onCollapseLevel: () => void;
  onExpandLevel: () => void;
  onSlashOpen: (rect: DOMRect, query: string) => void;
}

export function NodeEditor(props: Props) {
  const { node, renderingForId, cmds, isMirror } = props;
  const ref = useRef<HTMLDivElement>(null);
  const composingRef = useRef(false);
  const lastHtmlRef = useRef<string>(node.content);

  // Initial mount + when content changes externally (and we're not the active editor)
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (document.activeElement === el) return;
    const decorated = decorateContent(node.content || "");
    if (el.innerHTML !== decorated) {
      el.innerHTML = decorated;
    }
    lastHtmlRef.current = node.content;
  }, [node.content]);

  // Handle focus requests
  useEffect(() => {
    const req = props.focusRequest;
    if (!req || req.id !== renderingForId || req.target !== "content") return;
    const el = ref.current;
    if (!el) return;
    el.focus();
    placeCaret(el, req.caret);
    props.clearFocusRequest();
  }, [props.focusRequest, renderingForId, props]);

  function flushContent() {
    const el = ref.current;
    if (!el) return;
    const html = sanitizeContentHtml(el.innerHTML);
    if (html !== lastHtmlRef.current) {
      // store underlying HTML on the source node id (mirror writes through)
      cmds.setContent(node.id, html);
      lastHtmlRef.current = html;
    }
  }

  function onInput(e: React.FormEvent<HTMLDivElement>) {
    if (composingRef.current) return;
    flushContent();
    // Slash menu — fire AFTER the `/` glyph lands in the DOM.
    const ne = (e.nativeEvent as InputEvent) ?? null;
    if (ne && ne.inputType === "insertText" && ne.data === "/") {
      maybeOpenSlash();
    }
  }

  function maybeOpenSlash() {
    const el = ref.current;
    if (!el) return;
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return;
    const range = sel.getRangeAt(0).cloneRange();
    range.collapse(true);
    let rect = range.getClientRects()[0];
    if (!rect) rect = el.getBoundingClientRect();
    props.onSlashOpen(rect as DOMRect, "");
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const mod = e.metaKey || e.ctrlKey;

    // Formatting (Cmd+B/I/U)
    if (mod && !e.shiftKey && !e.altKey) {
      if (e.key.toLowerCase() === "b") {
        e.preventDefault();
        document.execCommand("bold");
        flushContent();
        return;
      }
      if (e.key.toLowerCase() === "i") {
        e.preventDefault();
        document.execCommand("italic");
        flushContent();
        return;
      }
      if (e.key.toLowerCase() === "u") {
        e.preventDefault();
        document.execCommand("underline");
        flushContent();
        return;
      }
    }

    // Cmd+Shift+[ZSD] — strikethrough, link, etc. (basic)
    if (mod && e.shiftKey && !e.altKey) {
      if (e.key.toLowerCase() === "x") {
        e.preventDefault();
        document.execCommand("strikeThrough");
        flushContent();
        return;
      }
      if (e.key.toLowerCase() === "k") {
        e.preventDefault();
        const url = window.prompt("Link URL");
        if (url) {
          document.execCommand("createLink", false, url);
          flushContent();
        }
        return;
      }
      // Cmd+Shift+D — duplicate (Mac)
      if (e.key.toLowerCase() === "d") {
        e.preventDefault();
        props.onDuplicate();
        return;
      }
      // Cmd+Shift+M — mirror
      if (e.key.toLowerCase() === "m") {
        e.preventDefault();
        props.onMirror();
        return;
      }
      // Cmd+Shift+Backspace — delete node
      if (e.key === "Backspace") {
        e.preventDefault();
        props.onDelete();
        return;
      }
    }

    // Cmd+Enter — complete
    if (mod && e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      props.onComplete();
      return;
    }

    // Cmd+. — zoom into this node
    if (mod && e.key === "." && !e.shiftKey) {
      e.preventDefault();
      props.onZoom();
      return;
    }

    // Cmd+up/down — collapse/expand level
    if (mod && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      if (e.key === "ArrowUp") props.onCollapseLevel();
      else props.onExpandLevel();
      return;
    }

    // Tab/Shift+Tab — indent/outdent
    if (e.key === "Tab") {
      e.preventDefault();
      if (e.shiftKey) props.onOutdent();
      else props.onIndent();
      return;
    }

    // Enter — new sibling (or split)
    if (e.key === "Enter" && !e.shiftKey && !mod) {
      e.preventDefault();
      const split = splitAtCaret(ref.current!);
      if (split) {
        props.onEnterCreateSibling(split.after, split.before);
      } else {
        props.onEnterCreateSibling(null, null);
      }
      return;
    }

    // Shift+Enter — note
    if (e.key === "Enter" && e.shiftKey && !mod) {
      e.preventDefault();
      props.onShiftEnter();
      return;
    }

    // Arrow up/down — move caret between nodes if at edge
    if (e.key === "ArrowUp" && !mod && !e.shiftKey && !e.altKey) {
      if (caretAtTop(ref.current!)) {
        if (props.moveFocus(-1)) e.preventDefault();
      }
      return;
    }
    if (e.key === "ArrowDown" && !mod && !e.shiftKey && !e.altKey) {
      if (caretAtBottom(ref.current!)) {
        if (props.moveFocus(1)) e.preventDefault();
      }
      return;
    }

    // Alt+Shift+up/down — move node up/down
    if (
      e.altKey &&
      e.shiftKey &&
      (e.key === "ArrowUp" || e.key === "ArrowDown")
    ) {
      e.preventDefault();
      if (e.key === "ArrowUp") props.onMoveUp();
      else props.onMoveDown();
      return;
    }

    // Backspace at start of empty/partial node
    if (e.key === "Backspace" && !mod && !e.altKey) {
      if (isContentEmpty(ref.current!)) {
        e.preventDefault();
        props.onDelete();
        return;
      }
      if (caretAtStart(ref.current!)) {
        e.preventDefault();
        props.onMergeUp();
        return;
      }
    }
  }

  return (
    <div
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      spellCheck
      className={cn("bl-content flex-1", isMirror && "italic")}
      data-placeholder=""
      onFocus={() => props.setFocused(true)}
      onBlur={() => {
        flushContent();
        props.setFocused(false);
      }}
      onInput={onInput}
      onCompositionStart={() => (composingRef.current = true)}
      onCompositionEnd={() => {
        composingRef.current = false;
        flushContent();
      }}
      onKeyDown={onKeyDown}
      onPaste={(e) => {
        e.preventDefault();
        const text = e.clipboardData.getData("text/plain");
        document.execCommand("insertText", false, text);
        flushContent();
      }}
    />
  );
}

// ----- Caret helpers ------------------------------------------------

function placeCaret(el: HTMLElement, caret: "start" | "end" | number) {
  const range = document.createRange();
  const sel = window.getSelection();
  if (!sel) return;
  if (el.childNodes.length === 0 || caret === "start") {
    range.selectNodeContents(el);
    range.collapse(true);
  } else if (caret === "end") {
    range.selectNodeContents(el);
    range.collapse(false);
  } else {
    // numeric — approximate by walking text nodes
    let remaining = caret;
    let placed = false;
    const walk = (n: Node) => {
      if (placed) return;
      if (n.nodeType === Node.TEXT_NODE) {
        const len = (n as Text).length;
        if (remaining <= len) {
          range.setStart(n, remaining);
          range.collapse(true);
          placed = true;
          return;
        }
        remaining -= len;
      } else {
        n.childNodes.forEach(walk);
      }
    };
    walk(el);
    if (!placed) {
      range.selectNodeContents(el);
      range.collapse(false);
    }
  }
  sel.removeAllRanges();
  sel.addRange(range);
}

function isContentEmpty(el: HTMLElement) {
  return !el.textContent || el.textContent.trim() === "";
}

function caretAtStart(el: HTMLElement) {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return false;
  const range = sel.getRangeAt(0);
  if (!el.contains(range.startContainer)) return false;
  const test = document.createRange();
  test.selectNodeContents(el);
  test.setEnd(range.startContainer, range.startOffset);
  return test.toString().length === 0;
}

function caretAtTop(el: HTMLElement) {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return false;
  const range = sel.getRangeAt(0).cloneRange();
  const startRect = range.getClientRects()[0];
  const elRect = el.getBoundingClientRect();
  if (!startRect) return true;
  return startRect.top - elRect.top < 4;
}

function caretAtBottom(el: HTMLElement) {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return false;
  const range = sel.getRangeAt(0).cloneRange();
  const rect = range.getClientRects()[0];
  const elRect = el.getBoundingClientRect();
  if (!rect) return true;
  return elRect.bottom - rect.bottom < 4;
}

function splitAtCaret(
  el: HTMLElement,
): { before: string; after: string } | null {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return null;
  const range = sel.getRangeAt(0);
  if (!el.contains(range.startContainer)) return null;
  // If at end → return null (handled by default new sibling with empty)
  const tail = document.createRange();
  tail.selectNodeContents(el);
  tail.setStart(range.startContainer, range.startOffset);
  const afterHtml = serializeRange(tail);
  const head = document.createRange();
  head.selectNodeContents(el);
  head.setEnd(range.startContainer, range.startOffset);
  const beforeHtml = serializeRange(head);
  if (!afterHtml) return null;
  return { before: beforeHtml, after: afterHtml };
}

function serializeRange(range: Range): string {
  const div = document.createElement("div");
  div.appendChild(range.cloneContents());
  return div.innerHTML;
}
