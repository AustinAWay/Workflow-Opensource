"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

interface Args {
  zoomedNodeId: string | null;
  parentNodeId: string | null;
  onUndo?: () => void;
  onRedo?: () => void;
}

export function useGlobalKeymap({
  zoomedNodeId,
  parentNodeId,
  onUndo,
  onRedo,
}: Args) {
  const router = useRouter();

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;

      // ⌘ + ' — go home
      if (e.key === "'") {
        e.preventDefault();
        router.push("/");
        return;
      }
      // ⌘ + , — zoom out one level
      if (e.key === ",") {
        e.preventDefault();
        if (parentNodeId) router.push(`/${parentNodeId}`);
        else router.push("/");
        return;
      }
      // ⌘ + Z / Shift+Z — undo/redo at structural level
      if (e.key.toLowerCase() === "z" && !e.shiftKey) {
        // Only handle structural undo if there is one — let contenteditable handle text
        if (onUndo && !isCaretInEditable()) {
          e.preventDefault();
          onUndo();
        }
        return;
      }
      if (e.key.toLowerCase() === "z" && e.shiftKey) {
        if (onRedo && !isCaretInEditable()) {
          e.preventDefault();
          onRedo();
        }
        return;
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [router, zoomedNodeId, parentNodeId, onUndo, onRedo]);
}

function isCaretInEditable() {
  const a = document.activeElement as HTMLElement | null;
  return !!a?.isContentEditable;
}
