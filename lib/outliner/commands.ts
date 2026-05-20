import * as Y from "yjs";
import {
  getNodesMap,
  newId,
  readNode,
  writeNode,
  type NodeType,
} from "@/lib/yjs/doc";
import {
  positionBetween,
  positionsBetween,
  comparePos,
} from "@/lib/outliner/position";
import { snapshotTree, descendantIds, rootId } from "@/lib/outliner/tree";

interface CommandCtx {
  doc: Y.Doc;
  userId: string;
}

function withTransaction<T>(doc: Y.Doc, fn: () => T): T {
  let res: T;
  doc.transact(() => {
    res = fn();
  });
  return res!;
}

function sortedChildren(
  doc: Y.Doc,
  parentId: string | null,
): { id: string; position: string }[] {
  const nodes = getNodesMap(doc);
  const out: { id: string; position: string }[] = [];
  nodes.forEach((m) => {
    const n = readNode(m);
    if (n.parentId === parentId) out.push({ id: n.id, position: n.position });
  });
  out.sort((a, b) => comparePos(a.position, b.position));
  return out;
}

export function createSibling(
  ctx: CommandCtx,
  afterNodeId: string,
  opts: { content?: string; nodeType?: NodeType } = {},
): string {
  const { doc, userId } = ctx;
  const nodes = getNodesMap(doc);
  const after = nodes.get(afterNodeId);
  if (!after) throw new Error("source node not found");
  const a = readNode(after);
  const sibs = sortedChildren(doc, a.parentId);
  const idx = sibs.findIndex((s) => s.id === afterNodeId);
  const nextPos = sibs[idx + 1]?.position ?? null;
  const newPos = positionBetween(a.position, nextPos);
  const id = newId();
  return withTransaction(doc, () => {
    writeNode(nodes, {
      id,
      parentId: a.parentId,
      position: newPos,
      content: opts.content ?? "",
      note: "",
      collapsed: false,
      completed: false,
      mirrorOf: null,
      nodeType: opts.nodeType ?? "bullet",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      createdBy: userId,
    });
    return id;
  });
}

export function createChild(
  ctx: CommandCtx,
  parentId: string,
  opts: { content?: string; nodeType?: NodeType; atStart?: boolean } = {},
): string {
  const { doc, userId } = ctx;
  const nodes = getNodesMap(doc);
  const kids = sortedChildren(doc, parentId);
  const newPos = opts.atStart
    ? positionBetween(null, kids[0]?.position ?? null)
    : positionBetween(kids[kids.length - 1]?.position ?? null, null);
  const id = newId();
  return withTransaction(doc, () => {
    writeNode(nodes, {
      id,
      parentId,
      position: newPos,
      content: opts.content ?? "",
      note: "",
      collapsed: false,
      completed: false,
      mirrorOf: null,
      nodeType: opts.nodeType ?? "bullet",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      createdBy: userId,
    });
    return id;
  });
}

export function indent(ctx: CommandCtx, nodeId: string): boolean {
  const { doc } = ctx;
  const nodes = getNodesMap(doc);
  const m = nodes.get(nodeId);
  if (!m) return false;
  const n = readNode(m);
  const sibs = sortedChildren(doc, n.parentId);
  const idx = sibs.findIndex((s) => s.id === nodeId);
  if (idx <= 0) return false;
  const newParent = sibs[idx - 1].id;
  const grandkids = sortedChildren(doc, newParent);
  const newPos = positionBetween(
    grandkids[grandkids.length - 1]?.position ?? null,
    null,
  );
  withTransaction(doc, () => {
    m.set("parentId", newParent);
    m.set("position", newPos);
    m.set("updatedAt", Date.now());
    const parent = nodes.get(newParent);
    if (parent) parent.set("collapsed", false);
  });
  return true;
}

export function outdent(ctx: CommandCtx, nodeId: string): boolean {
  const { doc } = ctx;
  const nodes = getNodesMap(doc);
  const m = nodes.get(nodeId);
  if (!m) return false;
  const n = readNode(m);
  if (!n.parentId) return false;
  const parent = nodes.get(n.parentId);
  if (!parent) return false;
  const grandParentId = (parent.get("parentId") as string | null) ?? null;
  const parentPos = parent.get("position") as string;
  const grandSibs = sortedChildren(doc, grandParentId);
  const idxOfParent = grandSibs.findIndex((s) => s.id === n.parentId);
  const nextPos = grandSibs[idxOfParent + 1]?.position ?? null;
  const newPos = positionBetween(parentPos, nextPos);
  withTransaction(doc, () => {
    m.set("parentId", grandParentId);
    m.set("position", newPos);
    m.set("updatedAt", Date.now());
  });
  return true;
}

export function moveBefore(ctx: CommandCtx, nodeId: string, beforeId: string) {
  const { doc } = ctx;
  const nodes = getNodesMap(doc);
  const m = nodes.get(nodeId);
  const target = nodes.get(beforeId);
  if (!m || !target) return false;
  if (isAncestor(doc, nodeId, beforeId)) return false;
  const t = readNode(target);
  const sibs = sortedChildren(doc, t.parentId).filter((s) => s.id !== nodeId);
  const idx = sibs.findIndex((s) => s.id === beforeId);
  const prevPos = sibs[idx - 1]?.position ?? null;
  const newPos = positionBetween(prevPos, t.position);
  withTransaction(doc, () => {
    m.set("parentId", t.parentId);
    m.set("position", newPos);
    m.set("updatedAt", Date.now());
  });
  return true;
}

export function moveAfter(ctx: CommandCtx, nodeId: string, afterId: string) {
  const { doc } = ctx;
  const nodes = getNodesMap(doc);
  const m = nodes.get(nodeId);
  const target = nodes.get(afterId);
  if (!m || !target) return false;
  if (isAncestor(doc, nodeId, afterId)) return false;
  const t = readNode(target);
  const sibs = sortedChildren(doc, t.parentId).filter((s) => s.id !== nodeId);
  const idx = sibs.findIndex((s) => s.id === afterId);
  const nextPos = sibs[idx + 1]?.position ?? null;
  const newPos = positionBetween(t.position, nextPos);
  withTransaction(doc, () => {
    m.set("parentId", t.parentId);
    m.set("position", newPos);
    m.set("updatedAt", Date.now());
  });
  return true;
}

export function moveInto(
  ctx: CommandCtx,
  nodeId: string,
  parentId: string,
  position: "first" | "last" = "last",
) {
  const { doc } = ctx;
  const nodes = getNodesMap(doc);
  const m = nodes.get(nodeId);
  const parent = nodes.get(parentId);
  if (!m || !parent) return false;
  if (nodeId === parentId) return false;
  if (isAncestor(doc, nodeId, parentId)) return false;
  const kids = sortedChildren(doc, parentId).filter((k) => k.id !== nodeId);
  const newPos =
    position === "first"
      ? positionBetween(null, kids[0]?.position ?? null)
      : positionBetween(kids[kids.length - 1]?.position ?? null, null);
  withTransaction(doc, () => {
    m.set("parentId", parentId);
    m.set("position", newPos);
    m.set("updatedAt", Date.now());
    parent.set("collapsed", false);
  });
  return true;
}

export function isAncestor(
  doc: Y.Doc,
  ancestorId: string,
  descendantId: string,
) {
  const nodes = getNodesMap(doc);
  let cur: string | null = descendantId;
  const seen = new Set<string>();
  while (cur && !seen.has(cur)) {
    seen.add(cur);
    const m = nodes.get(cur);
    if (!m) return false;
    const p = m.get("parentId") as string | null;
    if (p === ancestorId) return true;
    cur = p;
  }
  return false;
}

export function moveUp(ctx: CommandCtx, nodeId: string) {
  const { doc } = ctx;
  const nodes = getNodesMap(doc);
  const m = nodes.get(nodeId);
  if (!m) return false;
  const n = readNode(m);
  const sibs = sortedChildren(doc, n.parentId);
  const idx = sibs.findIndex((s) => s.id === nodeId);
  if (idx <= 0) return false;
  return moveBefore(ctx, nodeId, sibs[idx - 1].id);
}

export function moveDown(ctx: CommandCtx, nodeId: string) {
  const { doc } = ctx;
  const nodes = getNodesMap(doc);
  const m = nodes.get(nodeId);
  if (!m) return false;
  const n = readNode(m);
  const sibs = sortedChildren(doc, n.parentId);
  const idx = sibs.findIndex((s) => s.id === nodeId);
  if (idx === -1 || idx >= sibs.length - 1) return false;
  return moveAfter(ctx, nodeId, sibs[idx + 1].id);
}

export function setContent(ctx: CommandCtx, nodeId: string, content: string) {
  const m = getNodesMap(ctx.doc).get(nodeId);
  if (!m) return;
  ctx.doc.transact(() => {
    m.set("content", content);
    m.set("updatedAt", Date.now());
  });
}

export function setNote(ctx: CommandCtx, nodeId: string, note: string) {
  const m = getNodesMap(ctx.doc).get(nodeId);
  if (!m) return;
  ctx.doc.transact(() => {
    m.set("note", note);
    m.set("updatedAt", Date.now());
  });
}

export function setCollapsed(
  ctx: CommandCtx,
  nodeId: string,
  collapsed: boolean,
) {
  const m = getNodesMap(ctx.doc).get(nodeId);
  if (!m) return;
  ctx.doc.transact(() => {
    m.set("collapsed", collapsed);
    m.set("updatedAt", Date.now());
  });
}

export function setCompleted(
  ctx: CommandCtx,
  nodeId: string,
  completed: boolean,
) {
  const m = getNodesMap(ctx.doc).get(nodeId);
  if (!m) return;
  ctx.doc.transact(() => {
    m.set("completed", completed);
    m.set("updatedAt", Date.now());
  });
}

export function toggleCompleted(ctx: CommandCtx, nodeId: string) {
  const m = getNodesMap(ctx.doc).get(nodeId);
  if (!m) return;
  ctx.doc.transact(() => {
    m.set("completed", !m.get("completed"));
    m.set("updatedAt", Date.now());
  });
}

export function setNodeType(
  ctx: CommandCtx,
  nodeId: string,
  nodeType: NodeType,
) {
  const m = getNodesMap(ctx.doc).get(nodeId);
  if (!m) return;
  ctx.doc.transact(() => {
    m.set("nodeType", nodeType);
    m.set("updatedAt", Date.now());
  });
}

export function deleteNode(ctx: CommandCtx, nodeId: string) {
  const { doc } = ctx;
  const nodes = getNodesMap(doc);
  const m = nodes.get(nodeId);
  if (!m) return;
  const root = rootId(doc);
  if (root === nodeId) return;
  const tree = snapshotTree(doc);
  const descendants = descendantIds(tree, nodeId);
  withTransaction(doc, () => {
    for (const id of descendants) nodes.delete(id);
    nodes.delete(nodeId);
  });
}

export function duplicateNode(ctx: CommandCtx, nodeId: string): string | null {
  const { doc, userId } = ctx;
  const nodes = getNodesMap(doc);
  const m = nodes.get(nodeId);
  if (!m) return null;
  const n = readNode(m);
  const sibs = sortedChildren(doc, n.parentId);
  const idx = sibs.findIndex((s) => s.id === nodeId);
  const nextPos = sibs[idx + 1]?.position ?? null;
  const newPos = positionBetween(n.position, nextPos);
  const newRoot = newId();
  const idMap = new Map<string, string>();
  idMap.set(nodeId, newRoot);

  const tree = snapshotTree(doc);
  const descendants = descendantIds(tree, nodeId);
  for (const d of descendants) idMap.set(d, newId());

  withTransaction(doc, () => {
    writeNode(nodes, {
      ...n,
      id: newRoot,
      position: newPos,
      content: appendDuplicateTag(n.content),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      createdBy: userId,
    });
    for (const d of descendants) {
      const orig = nodes.get(d);
      if (!orig) continue;
      const data = readNode(orig);
      writeNode(nodes, {
        ...data,
        id: idMap.get(d)!,
        parentId: idMap.get(data.parentId!) ?? newRoot,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        createdBy: userId,
      });
    }
  });
  return newRoot;
}

function appendDuplicateTag(content: string) {
  if (/\#copy(\b|$)/.test(content)) return content;
  return (content.trim() + " #copy").trim();
}

export function createMirror(
  ctx: CommandCtx,
  sourceNodeId: string,
  destination: { parentId: string; index?: number },
): string | null {
  const { doc, userId } = ctx;
  const nodes = getNodesMap(doc);
  const source = nodes.get(sourceNodeId);
  if (!source) return null;
  if (isAncestor(doc, sourceNodeId, destination.parentId)) return null;
  if (sourceNodeId === destination.parentId) return null;
  const kids = sortedChildren(doc, destination.parentId);
  const newPos =
    destination.index != null
      ? positionBetween(
          kids[destination.index - 1]?.position ?? null,
          kids[destination.index]?.position ?? null,
        )
      : positionBetween(kids[kids.length - 1]?.position ?? null, null);
  const id = newId();
  withTransaction(doc, () => {
    writeNode(nodes, {
      id,
      parentId: destination.parentId,
      position: newPos,
      content: "",
      note: "",
      collapsed: false,
      completed: false,
      mirrorOf: sourceNodeId,
      nodeType: "bullet",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      createdBy: userId,
    });
  });
  return id;
}

export function detachMirror(ctx: CommandCtx, nodeId: string) {
  const { doc, userId } = ctx;
  const nodes = getNodesMap(doc);
  const m = nodes.get(nodeId);
  if (!m) return;
  const mirrorOf = m.get("mirrorOf") as string | null;
  if (!mirrorOf) return;
  const src = nodes.get(mirrorOf);
  if (!src) return;
  const data = readNode(src);
  withTransaction(doc, () => {
    m.set("content", data.content);
    m.set("note", data.note);
    m.set("mirrorOf", null);
    m.set("updatedAt", Date.now());
    // also duplicate descendants under this node
    const tree = snapshotTree(doc);
    const descendants = descendantIds(tree, mirrorOf);
    const idMap = new Map<string, string>();
    idMap.set(mirrorOf, nodeId);
    for (const d of descendants) idMap.set(d, newId());
    for (const d of descendants) {
      const orig = nodes.get(d);
      if (!orig) continue;
      const od = readNode(orig);
      writeNode(nodes, {
        ...od,
        id: idMap.get(d)!,
        parentId: idMap.get(od.parentId!) ?? nodeId,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        createdBy: userId,
      });
    }
  });
}

export function findMirrorsOf(doc: Y.Doc, sourceId: string): string[] {
  const out: string[] = [];
  getNodesMap(doc).forEach((m, key) => {
    if (m.get("mirrorOf") === sourceId) out.push(key);
  });
  return out;
}

export function sortChildrenAlpha(
  ctx: CommandCtx,
  parentId: string,
  dir: "asc" | "desc",
) {
  const { doc } = ctx;
  const nodes = getNodesMap(doc);
  const kids = sortedChildren(doc, parentId);
  const sorted = [...kids].sort((a, b) => {
    const ac = (nodes.get(a.id)?.get("content") as string) ?? "";
    const bc = (nodes.get(b.id)?.get("content") as string) ?? "";
    return dir === "asc" ? ac.localeCompare(bc) : bc.localeCompare(ac);
  });
  if (sorted.length === 0) return;
  const positions = positionsBetween(null, null, sorted.length);
  withTransaction(doc, () => {
    sorted.forEach((s, i) => {
      const m = nodes.get(s.id);
      if (m) {
        m.set("position", positions[i]);
        m.set("updatedAt", Date.now());
      }
    });
  });
}

export function copyInternalLink(nodeId: string) {
  if (typeof window === "undefined") return;
  const url = `${window.location.origin}/${nodeId}`;
  navigator.clipboard?.writeText(url);
}
