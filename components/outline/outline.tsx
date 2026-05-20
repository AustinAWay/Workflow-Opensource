"use client";

import * as Y from "yjs";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bullet } from "./bullet";
import { SlashMenu } from "@/components/chrome/slash-menu";
import { flattenVisible, type TreeNode } from "@/lib/outliner/tree";
import { useAppShell } from "@/components/chrome/app-shell";
import { useOutlineCommands } from "./use-outline-commands";
import { DndCtx, useDnd } from "./dnd";
import { stripHtml } from "@/lib/outliner/sanitize";
import { LOCAL_USER } from "@/lib/yjs/doc";

/**
 * Renders a flat virtual list of bullets from a Yjs tree, filtered by the
 * current search query and the "hide completed" toggle.
 */
export function Outline({
  doc,
  tree,
  root,
}: {
  doc: Y.Doc;
  tree: Map<string, TreeNode>;
  root: string;
}) {
  const router = useRouter();
  const { hideCompleted, searchQuery } = useAppShell();
  const cmds = useOutlineCommands(doc, LOCAL_USER);

  const [focusedId, setFocusedId] = useState<string | null>(null);
  const focusRequestRef = useRef<{
    id: string;
    target: "content" | "note";
    caret: "start" | "end" | number;
  } | null>(null);

  const rootNode = tree.get(root);

  const flat = useMemo(
    () => flattenVisible(tree, rootNode?.childIds ?? [], { hideCompleted }),
    [tree, rootNode, hideCompleted],
  );

  const requestFocus = useCallback(
    (
      id: string,
      target: "content" | "note" = "content",
      caret: "start" | "end" | number = "end",
    ) => {
      focusRequestRef.current = { id, target, caret };
      setFocusedId(id);
    },
    [],
  );

  // Listen for "focus note" / "filter" events from the bullet menu and tag clicks.
  useEffect(() => {
    const onFocusNote = (e: Event) => {
      const det = (e as CustomEvent<{ nodeId: string }>).detail;
      requestFocus(det.nodeId, "note", "start");
    };
    window.addEventListener("bl:focus-note", onFocusNote);
    return () => window.removeEventListener("bl:focus-note", onFocusNote);
  }, [requestFocus]);

  // Filter by search term — checks rendered text only (HTML stripped).
  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return flat;
    return flat.filter((row) => {
      const text = (
        stripHtml(row.node.content) +
        " " +
        stripHtml(row.node.note ?? "")
      ).toLowerCase();
      return text.includes(q);
    });
  }, [flat, searchQuery]);

  // Inline `#tag` / `@mention` click → set the global filter to that token.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t) return;
      const tag = t.closest("[data-tag]") as HTMLElement | null;
      if (tag) {
        const v = tag.getAttribute("data-tag");
        if (v) {
          e.preventDefault();
          window.dispatchEvent(
            new CustomEvent("bl:filter", { detail: { query: `#${v}` } }),
          );
        }
      }
      const men = t.closest("[data-mention]") as HTMLElement | null;
      if (men) {
        const v = men.getAttribute("data-mention");
        if (v) {
          e.preventDefault();
          window.dispatchEvent(
            new CustomEvent("bl:filter", { detail: { query: `@${v}` } }),
          );
        }
      }
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  // Seed a single empty bullet under the workspace root the first time.
  const bootstrappedOnceRef = useRef<string | null>(null);
  useEffect(() => {
    if (!rootNode) return;
    if (bootstrappedOnceRef.current === root) return;
    if (rootNode.parentId !== null) return;
    if (rootNode.childIds.length > 0) {
      bootstrappedOnceRef.current = root;
      return;
    }
    const newId = cmds.createChild(root);
    requestFocus(newId, "content", "start");
    bootstrappedOnceRef.current = root;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [root, rootNode]);

  // Arrow-up / arrow-down navigation across visible rows.
  const nodeIdsInOrder = filtered.map((r) => r.node.id);
  const moveFocus = useCallback(
    (dir: -1 | 1, fromId: string) => {
      const idx = nodeIdsInOrder.indexOf(fromId);
      const nextIdx = idx + dir;
      if (nextIdx < 0 || nextIdx >= nodeIdsInOrder.length) return false;
      requestFocus(
        nodeIdsInOrder[nextIdx],
        "content",
        dir === 1 ? "start" : "end",
      );
      return true;
    },
    [nodeIdsInOrder, requestFocus],
  );

  const [slashState, setSlashState] = useState<{
    nodeId: string;
    rect: DOMRect;
    query: string;
  } | null>(null);

  const dnd = useDnd();

  return (
    <DndCtx.Provider value={dnd}>
      <div className="bl-outline">
        {!searchQuery && rootNode && (
          <ZoomedTitle
            node={rootNode}
            cmds={cmds}
            requestFocus={requestFocus}
          />
        )}
        <div data-outline-root={root}>
          {filtered.map(({ node, depth }) => (
            <Bullet
              key={node.id}
              tree={tree}
              node={node}
              depth={depth}
              cmds={cmds}
              focused={focusedId === node.id}
              focusRequest={
                focusRequestRef.current?.id === node.id
                  ? focusRequestRef.current
                  : null
              }
              clearFocusRequest={() => {
                if (focusRequestRef.current?.id === node.id) {
                  focusRequestRef.current = null;
                }
              }}
              setFocused={(target) => setFocusedId(target)}
              moveFocus={moveFocus}
              requestFocus={requestFocus}
              openSlash={(rect, query) => {
                setSlashState({ nodeId: node.id, rect, query });
              }}
              onZoom={(id) => router.push(`/${id}`)}
            />
          ))}
          {filtered.length === 0 && searchQuery && (
            <div className="text-sm text-muted-foreground py-4">
              No bullets match “{searchQuery}”.
            </div>
          )}
        </div>
      </div>
      {slashState && (
        <SlashMenu
          state={slashState}
          tree={tree}
          cmds={cmds}
          close={() => setSlashState(null)}
        />
      )}
    </DndCtx.Provider>
  );
}

function ZoomedTitle({
  node,
  cmds,
  requestFocus,
}: {
  node: TreeNode;
  cmds: ReturnType<typeof useOutlineCommands>;
  requestFocus: (
    id: string,
    target: "content" | "note",
    caret: "start" | "end" | number,
  ) => void;
}) {
  return (
    <div className="mb-4">
      <h1
        contentEditable
        suppressContentEditableWarning
        className="text-2xl font-semibold leading-tight outline-none focus:bg-accent/30 rounded px-1 -mx-1"
        onBlur={(e) => cmds.setContent(node.id, e.currentTarget.innerHTML)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            (e.target as HTMLElement).blur();
            const newId = cmds.createChild(node.id, { atStart: true });
            requestFocus(newId, "content", "start");
          }
        }}
        dangerouslySetInnerHTML={{ __html: node.content || "Untitled" }}
      />
    </div>
  );
}
