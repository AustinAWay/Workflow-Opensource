"use client";

import * as Y from "yjs";
import { useMemo } from "react";
import * as C from "@/lib/outliner/commands";

export type OutlineCommands = ReturnType<typeof useOutlineCommands>;

export function useOutlineCommands(doc: Y.Doc, userId: string) {
  return useMemo(() => {
    const ctx = { doc, userId };
    return {
      ctx,
      createSibling: (
        afterId: string,
        opts?: Parameters<typeof C.createSibling>[2],
      ) => C.createSibling(ctx, afterId, opts),
      createChild: (
        parentId: string,
        opts?: Parameters<typeof C.createChild>[2],
      ) => C.createChild(ctx, parentId, opts),
      indent: (nodeId: string) => C.indent(ctx, nodeId),
      outdent: (nodeId: string) => C.outdent(ctx, nodeId),
      moveUp: (nodeId: string) => C.moveUp(ctx, nodeId),
      moveDown: (nodeId: string) => C.moveDown(ctx, nodeId),
      moveBefore: (nodeId: string, beforeId: string) =>
        C.moveBefore(ctx, nodeId, beforeId),
      moveAfter: (nodeId: string, afterId: string) =>
        C.moveAfter(ctx, nodeId, afterId),
      moveInto: (nodeId: string, parentId: string, pos?: "first" | "last") =>
        C.moveInto(ctx, nodeId, parentId, pos),
      setContent: (id: string, html: string) => C.setContent(ctx, id, html),
      setNote: (id: string, html: string) => C.setNote(ctx, id, html),
      setCollapsed: (id: string, v: boolean) => C.setCollapsed(ctx, id, v),
      setCompleted: (id: string, v: boolean) => C.setCompleted(ctx, id, v),
      toggleCompleted: (id: string) => C.toggleCompleted(ctx, id),
      setNodeType: (id: string, t: Parameters<typeof C.setNodeType>[2]) =>
        C.setNodeType(ctx, id, t),
      deleteNode: (id: string) => C.deleteNode(ctx, id),
      duplicateNode: (id: string) => C.duplicateNode(ctx, id),
      createMirror: (
        sourceId: string,
        dest: { parentId: string; index?: number },
      ) => C.createMirror(ctx, sourceId, dest),
      detachMirror: (id: string) => C.detachMirror(ctx, id),
      findMirrorsOf: (id: string) => C.findMirrorsOf(doc, id),
      sortChildrenAlpha: (parentId: string, dir: "asc" | "desc") =>
        C.sortChildrenAlpha(ctx, parentId, dir),
      copyInternalLink: C.copyInternalLink,
    };
  }, [doc, userId]);
}
