"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as Y from "yjs";
import { Loader2 } from "lucide-react";
import { useYjsDoc } from "@/lib/yjs/use-yjs";
import { ensureWorkspaceRoot, getNodesMap, LOCAL_USER } from "@/lib/yjs/doc";
import { rootId, snapshotTree, type TreeNode } from "@/lib/outliner/tree";
import { useGlobalKeymap } from "@/lib/outliner/keymap";
import { useAppShell } from "@/components/chrome/app-shell";
import { Outline } from "./outline";
import { Breadcrumbs } from "./breadcrumbs";
import { JumpPalette } from "@/components/chrome/jump-palette";

/**
 * Wires the local Yjs doc to the outline.
 *
 * Lifecycle:
 *   1. acquire / share a cached Y.Doc by docId
 *   2. wait for IndexedDB to hydrate
 *   3. seed a workspace root the first time
 *   4. snapshot the tree on every Yjs update (cheap; doc is tiny per write)
 *   5. render either the workspace root or the zoomed subtree
 */
export function Workspace({ zoomedNodeId }: { zoomedNodeId: string | null }) {
  const { docId } = useAppShell();
  const { doc, synced } = useYjsDoc(docId);
  const [bootstrapped, setBootstrapped] = useState(false);

  // Structural undo manager — text edits are still handled by contentEditable.
  const undoMgrRef = useRef<Y.UndoManager | null>(null);
  useEffect(() => {
    if (!doc) return;
    const um = new Y.UndoManager(getNodesMap(doc), {
      captureTimeout: 400,
      trackedOrigins: new Set([null]),
    });
    undoMgrRef.current = um;
    return () => {
      um.destroy();
      undoMgrRef.current = null;
    };
  }, [doc]);

  // Seed the workspace root the first time the doc hydrates.
  useEffect(() => {
    if (!doc || !synced) return;
    ensureWorkspaceRoot(doc, LOCAL_USER);
    setBootstrapped(true);
  }, [doc, synced]);

  // Re-snapshot the tree on every doc update.
  const [rev, setRev] = useState(0);
  useEffect(() => {
    if (!doc) return;
    const fn = () => setRev((r) => r + 1);
    doc.on("update", fn);
    return () => doc.off("update", fn);
  }, [doc]);

  const tree = useMemo<Map<string, TreeNode> | null>(() => {
    if (!doc) return null;
    return snapshotTree(doc);
    // rev triggers a re-snapshot
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc, rev, bootstrapped]);

  const parentNodeId = useMemo(() => {
    if (!doc || !zoomedNodeId) return null;
    const m = getNodesMap(doc).get(zoomedNodeId);
    return (m?.get("parentId") as string | null) ?? null;
  }, [doc, zoomedNodeId]);

  useGlobalKeymap({
    zoomedNodeId,
    parentNodeId,
    onUndo: () => undoMgrRef.current?.undo(),
    onRedo: () => undoMgrRef.current?.redo(),
  });

  const activeRootId = useMemo(() => {
    if (!doc) return null;
    return zoomedNodeId ?? rootId(doc);
  }, [doc, zoomedNodeId]);

  const ready = doc && synced && bootstrapped && tree && activeRootId;

  return (
    <>
      {ready ? (
        <div className="max-w-4xl mx-auto px-8 pt-6 pb-32">
          <Breadcrumbs tree={tree} activeNodeId={activeRootId} />
          <Outline doc={doc} tree={tree} root={activeRootId} />
          <div className="mt-12 text-xs text-muted-foreground text-right opacity-60">
            Brainlift · ⌘K jump · ⌘. zoom · ⌘, out · ⌘⏎ complete
          </div>
        </div>
      ) : (
        <div className="h-full flex items-center justify-center text-muted-foreground">
          <Loader2 className="size-4 animate-spin mr-2" />
          Loading…
        </div>
      )}
      <JumpPalette tree={tree ?? undefined} />
    </>
  );
}
