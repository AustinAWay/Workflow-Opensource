"use client";

import { useEffect, useState } from "react";
import * as Y from "yjs";
import { acquireProvider, type ProviderHandles } from "./provider";

/**
 * Acquire a cached Y.Doc by `docId`. The same Doc is returned for the
 * lifetime of all subscribers; IndexedDB sync resolves once.
 */
export function useYjsDoc(docId: string) {
  const [handles, setHandles] = useState<ProviderHandles | null>(null);
  const [synced, setSynced] = useState(false);

  useEffect(() => {
    const h = acquireProvider(docId);
    setHandles(h);

    let mounted = true;
    h.synced.then(() => {
      if (mounted) setSynced(true);
    });

    return () => {
      mounted = false;
      h.release();
    };
  }, [docId]);

  return { doc: handles?.doc as Y.Doc | undefined, synced };
}

/**
 * Force a re-render on any update to a Y.Doc (or a sub-type within it).
 * Use this for views that observe the whole tree shape.
 */
export function useYjsRev(
  doc: Y.Doc | undefined,
  target?: Y.AbstractType<unknown>,
) {
  const [, setRev] = useState(0);
  useEffect(() => {
    if (!doc) return;
    const bump = () => setRev((r) => r + 1);
    const t = target ?? doc;
    if (t instanceof Y.Doc) {
      t.on("update", bump);
      return () => t.off("update", bump);
    }
    t.observeDeep(bump);
    return () => t.unobserveDeep(bump);
  }, [doc, target]);
}
