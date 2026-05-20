"use client";

import { useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { type TreeNode } from "@/lib/outliner/tree";
import { type OutlineCommands } from "./use-outline-commands";
import { NodeEditor } from "./node-editor";
import { NoteEditor } from "./note-editor";
import { BulletMenu } from "./bullet-menu";
import { useDndCtx, detectDropMode, useAutoscroll } from "./dnd";

interface BulletProps {
  tree: Map<string, TreeNode>;
  node: TreeNode;
  depth: number;
  cmds: OutlineCommands;
  focused: boolean;
  focusRequest: {
    id: string;
    target: "content" | "note";
    caret: "start" | "end" | number;
  } | null;
  clearFocusRequest: () => void;
  setFocused: (id: string | null) => void;
  moveFocus: (dir: -1 | 1, fromId: string) => boolean;
  requestFocus: (
    id: string,
    target?: "content" | "note",
    caret?: "start" | "end" | number,
  ) => void;
  openSlash: (rect: DOMRect, query: string) => void;
  onZoom: (nodeId: string) => void;
}

export function Bullet(props: BulletProps) {
  const {
    tree,
    node,
    depth,
    cmds,
    focusRequest,
    clearFocusRequest,
    setFocused,
    moveFocus,
    requestFocus,
    openSlash,
    onZoom,
  } = props;

  const hasChildren = node.childCount > 0;
  const isMirror = !!node.mirrorOf;
  const source = isMirror ? tree.get(node.mirrorOf!) : null;
  const displayNode = source ?? node;

  const rowRef = useRef<HTMLDivElement>(null);
  const dnd = useDndCtx();
  const autoscroll = useAutoscroll();
  const [hoverDrop, setHoverDrop] = useState<
    "before" | "after" | "child" | null
  >(null);

  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", node.id);
    dnd.setDragging(node.id);
  };
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    autoscroll.onDrag(e);
    if (!dnd.draggingId || dnd.draggingId === node.id) return;
    const rect = rowRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mode = detectDropMode(e, rect, hasChildren);
    setHoverDrop(mode);
  };
  const handleDragLeave = () => setHoverDrop(null);
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    autoscroll.onDragEnd();
    const sourceId = dnd.draggingId ?? e.dataTransfer.getData("text/plain");
    setHoverDrop(null);
    dnd.setDragging(null);
    if (!sourceId || sourceId === node.id) return;
    if (hoverDrop === "before") cmds.moveBefore(sourceId, node.id);
    else if (hoverDrop === "child") cmds.moveInto(sourceId, node.id, "last");
    else cmds.moveAfter(sourceId, node.id);
  };
  const handleDragEnd = () => {
    autoscroll.onDragEnd();
    dnd.setDragging(null);
    setHoverDrop(null);
  };

  return (
    <div
      className="relative"
      style={{ paddingLeft: depth * 24 }}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {hoverDrop === "before" && <div className="bl-drop-line" />}
      <div
        ref={rowRef}
        data-node-id={node.id}
        data-has-children={hasChildren ? "true" : "false"}
        data-completed={node.completed ? "true" : "false"}
        data-node-type={node.nodeType}
        className={cn(
          "bl-node-row group",
          hoverDrop === "child" && "bl-drop-nest",
        )}
      >
        {/* Hover kebab — sits outside the row to the left so it never crowds the dot */}
        <BulletMenu
          node={node}
          tree={tree}
          cmds={cmds}
          onZoom={() => onZoom(node.id)}
        />

        {/* Caret / chevron — only on parents */}
        <button
          type="button"
          aria-label={node.collapsed ? "Expand" : "Collapse"}
          className="bl-caret"
          data-collapsed={node.collapsed ? "true" : "false"}
          onClick={(e) => {
            if (!hasChildren) return;
            e.preventDefault();
            cmds.setCollapsed(node.id, !node.collapsed);
          }}
          onDoubleClick={(e) => {
            if (!hasChildren) return;
            e.preventDefault();
            e.stopPropagation();
            // Recursively expand/collapse the whole subtree
            const collapseAll = !node.collapsed;
            const walk = (id: string) => {
              const n = tree.get(id);
              if (!n) return;
              if (n.childCount > 0) cmds.setCollapsed(id, collapseAll);
              for (const c of n.childIds) walk(c);
            };
            walk(node.id);
          }}
          tabIndex={-1}
        >
          {hasChildren && <ChevronRight className="size-3" />}
        </button>

        {/* Bullet dot — click to zoom (or toggle complete on todos), drag to move */}
        <button
          type="button"
          draggable
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          className="bl-bullet cursor-grab active:cursor-grabbing"
          data-collapsed-children={
            node.collapsed && hasChildren ? "true" : "false"
          }
          title={
            node.nodeType === "todo"
              ? "Click to toggle complete · drag to move · ⌘. to zoom"
              : "Click to zoom in · drag to move · shift-click to complete"
          }
          onClick={(e) => {
            // Todos: the bullet IS the checkbox — clicking toggles complete.
            if (node.nodeType === "todo") {
              cmds.toggleCompleted(node.id);
              return;
            }
            if (e.shiftKey) {
              cmds.toggleCompleted(node.id);
              return;
            }
            onZoom(node.id);
          }}
        >
          <span className="bl-bullet-dot" />
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <NodeEditor
              node={displayNode}
              renderingForId={node.id}
              isMirror={isMirror}
              cmds={cmds}
              focusRequest={
                focusRequest && focusRequest.target === "content"
                  ? focusRequest
                  : null
              }
              clearFocusRequest={clearFocusRequest}
              setFocused={(v) => setFocused(v ? node.id : null)}
              moveFocus={(dir) => moveFocus(dir, node.id)}
              onEnterCreateSibling={(splitAfterHtml, splitBeforeHtml) => {
                if (splitBeforeHtml != null) {
                  cmds.setContent(node.id, splitBeforeHtml);
                }
                const newId =
                  node.childCount > 0 && !node.collapsed
                    ? cmds.createChild(node.id, {
                        atStart: true,
                        content: splitAfterHtml ?? "",
                      })
                    : cmds.createSibling(node.id, {
                        content: splitAfterHtml ?? "",
                      });
                requestFocus(newId, "content", "start");
              }}
              onIndent={() => {
                if (cmds.indent(node.id))
                  requestFocus(node.id, "content", "end");
              }}
              onOutdent={() => {
                if (cmds.outdent(node.id))
                  requestFocus(node.id, "content", "end");
              }}
              onShiftEnter={() => {
                if (!node.note) {
                  cmds.setNote(node.id, "");
                }
                requestFocus(node.id, "note", "start");
              }}
              onComplete={() => cmds.toggleCompleted(node.id)}
              onZoom={() => onZoom(node.id)}
              onDelete={() => {
                // try to focus previous sibling/parent
                moveFocus(-1, node.id);
                cmds.deleteNode(node.id);
              }}
              onMergeUp={() => {
                // backspace at start of empty/partial — outdent or delete
                if (!node.content || node.content === "<br>") {
                  cmds.deleteNode(node.id);
                  moveFocus(-1, node.id);
                } else {
                  // pull caret to previous
                  moveFocus(-1, node.id);
                }
              }}
              onDuplicate={() => {
                const id = cmds.duplicateNode(node.id);
                if (id) requestFocus(id, "content", "end");
              }}
              onMirror={() => {
                if (source) return;
                const id = cmds.createMirror(node.id, {
                  parentId: node.parentId ?? node.id,
                });
                if (id) requestFocus(id, "content", "end");
              }}
              onMoveUp={() => cmds.moveUp(node.id)}
              onMoveDown={() => cmds.moveDown(node.id)}
              onCollapseLevel={() => {
                // collapse all siblings at same parent
                if (!node.parentId) return;
                const p = tree.get(node.parentId);
                if (!p) return;
                for (const c of p.childIds) cmds.setCollapsed(c, true);
              }}
              onExpandLevel={() => {
                if (!node.parentId) return;
                const p = tree.get(node.parentId);
                if (!p) return;
                for (const c of p.childIds) cmds.setCollapsed(c, false);
              }}
              onSlashOpen={(rect, query) => openSlash(rect, query)}
            />
          </div>
          {(node.note != null && node.note !== "") ||
          focusRequest?.target === "note" ? (
            <NoteEditor
              node={displayNode}
              renderingForId={node.id}
              cmds={cmds}
              focusRequest={
                focusRequest && focusRequest.target === "note"
                  ? focusRequest
                  : null
              }
              clearFocusRequest={clearFocusRequest}
              moveFocusOut={() => requestFocus(node.id, "content", "end")}
            />
          ) : null}
        </div>
      </div>
      {hoverDrop === "after" && <div className="bl-drop-line" />}

      {
        hasChildren &&
          !node.collapsed &&
          null /* children rendered by flatten */
      }
    </div>
  );
}
