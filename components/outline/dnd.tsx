"use client";

import { createContext, useContext, useRef, useState } from "react";

interface DropTarget {
  nodeId: string;
  mode: "before" | "after" | "child";
}

interface DndState {
  draggingId: string | null;
  setDragging: (id: string | null) => void;
  hover: DropTarget | null;
  setHover: (t: DropTarget | null) => void;
}

export const DndCtx = createContext<DndState | null>(null);

export function useDnd() {
  const [draggingId, setDragging] = useState<string | null>(null);
  const [hover, setHover] = useState<DropTarget | null>(null);
  return { draggingId, setDragging, hover, setHover };
}

export function useDndCtx() {
  const c = useContext(DndCtx);
  if (!c) throw new Error("useDndCtx outside provider");
  return c;
}

export function detectDropMode(
  e: React.DragEvent | DragEvent,
  rowRect: DOMRect,
  hasChildren: boolean,
): "before" | "after" | "child" {
  const y = e.clientY - rowRect.top;
  const x = e.clientX - rowRect.left;
  if (y < rowRect.height * 0.35) return "before";
  if (y > rowRect.height * 0.65) return hasChildren ? "after" : "after";
  return x > 48 ? "child" : "after";
}

export function useAutoscroll() {
  const raf = useRef<number | null>(null);
  function onDrag(e: React.DragEvent | DragEvent) {
    const margin = 60;
    const speed = 12;
    const stop = () => {
      if (raf.current != null) cancelAnimationFrame(raf.current);
      raf.current = null;
    };
    stop();
    const dy =
      e.clientY < margin
        ? -speed
        : e.clientY > window.innerHeight - margin
          ? speed
          : 0;
    if (dy === 0) return;
    const tick = () => {
      window.scrollBy(0, dy);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }
  function onDragEnd() {
    if (raf.current != null) cancelAnimationFrame(raf.current);
    raf.current = null;
  }
  return { onDrag, onDragEnd };
}
