"use client";

import * as Y from "yjs";
import { IndexeddbPersistence } from "y-indexeddb";

/**
 * Brainlift is a local-first outliner.
 *
 * A single Y.Doc per `docId` is cached at the module level so that React
 * route transitions (e.g. zooming into a node) don't tear it down and force
 * a re-hydration flicker from IndexedDB. The cache is reference-counted —
 * when the last subscriber unmounts, the Doc is destroyed after a short
 * grace period in case React immediately re-mounts in the same tick.
 */

export interface ProviderHandles {
  doc: Y.Doc;
  idb: IndexeddbPersistence;
  synced: Promise<void>;
  refCount: number;
  release: () => void;
}

const cache = new Map<string, ProviderHandles>();
const teardownTimers = new Map<string, ReturnType<typeof setTimeout>>();
const TEARDOWN_GRACE_MS = 2000;

export function acquireProvider(docId: string): ProviderHandles {
  const pending = teardownTimers.get(docId);
  if (pending) {
    clearTimeout(pending);
    teardownTimers.delete(docId);
  }

  const existing = cache.get(docId);
  if (existing) {
    existing.refCount += 1;
    return existing;
  }

  const doc = new Y.Doc();
  const idb = new IndexeddbPersistence(`brainlift:${docId}`, doc);

  const handles: ProviderHandles = {
    doc,
    idb,
    synced: idb.whenSynced.then(() => {}),
    refCount: 1,
    release() {
      handles.refCount -= 1;
      if (handles.refCount > 0) return;
      const t = setTimeout(() => {
        teardownTimers.delete(docId);
        if (handles.refCount > 0) return;
        cache.delete(docId);
        try {
          idb.destroy();
        } catch {}
        doc.destroy();
      }, TEARDOWN_GRACE_MS);
      teardownTimers.set(docId, t);
    },
  };

  cache.set(docId, handles);
  return handles;
}
