import * as Y from "yjs";
import {
  getNodesMap,
  getMetaMap,
  readNode,
  type NodeData,
} from "@/lib/yjs/doc";
import { comparePos } from "@/lib/outliner/position";

export interface TreeNode extends NodeData {
  childIds: string[];
  childCount: number;
}

export function snapshotTree(doc: Y.Doc): Map<string, TreeNode> {
  const nodes = getNodesMap(doc);
  const out = new Map<string, TreeNode>();
  const childrenByParent = new Map<string | null, NodeData[]>();
  nodes.forEach((m) => {
    const n = readNode(m);
    const bucket = childrenByParent.get(n.parentId) ?? [];
    bucket.push(n);
    childrenByParent.set(n.parentId, bucket);
  });
  for (const list of childrenByParent.values()) {
    list.sort((a, b) => comparePos(a.position, b.position));
  }
  nodes.forEach((m) => {
    const n = readNode(m);
    const children = childrenByParent.get(n.id) ?? [];
    out.set(n.id, {
      ...n,
      childIds: children.map((c) => c.id),
      childCount: children.length,
    });
  });
  return out;
}

export function rootId(doc: Y.Doc): string | null {
  return (getMetaMap(doc).get("rootId") as string | null) ?? null;
}

export function getPath(
  tree: Map<string, TreeNode>,
  nodeId: string,
): TreeNode[] {
  const path: TreeNode[] = [];
  let curId: string | null = nodeId;
  const seen = new Set<string>();
  while (curId && !seen.has(curId)) {
    seen.add(curId);
    const n = tree.get(curId);
    if (!n) break;
    path.unshift(n);
    curId = n.parentId;
  }
  return path;
}

export function siblings(
  tree: Map<string, TreeNode>,
  nodeId: string,
): TreeNode[] {
  const n = tree.get(nodeId);
  if (!n) return [];
  if (n.parentId === null) {
    const roots: TreeNode[] = [];
    for (const cand of tree.values()) {
      if (cand.parentId === null) roots.push(cand);
    }
    roots.sort((a, b) => comparePos(a.position, b.position));
    return roots;
  }
  const parent = tree.get(n.parentId);
  if (!parent) return [];
  return parent.childIds
    .map((id) => tree.get(id))
    .filter((x): x is TreeNode => Boolean(x));
}

export function flattenVisible(
  tree: Map<string, TreeNode>,
  rootIds: string[],
  opts: { hideCompleted?: boolean } = {},
): { node: TreeNode; depth: number }[] {
  const out: { node: TreeNode; depth: number }[] = [];
  const walk = (id: string, depth: number) => {
    const n = tree.get(id);
    if (!n) return;
    if (opts.hideCompleted && n.completed) return;
    out.push({ node: n, depth });
    if (n.collapsed) return;
    for (const c of n.childIds) walk(c, depth + 1);
  };
  for (const id of rootIds) walk(id, 0);
  return out;
}

export function descendantIds(
  tree: Map<string, TreeNode>,
  nodeId: string,
): string[] {
  const out: string[] = [];
  const walk = (id: string) => {
    const n = tree.get(id);
    if (!n) return;
    for (const c of n.childIds) {
      out.push(c);
      walk(c);
    }
  };
  walk(nodeId);
  return out;
}

export function findAllTags(tree: Map<string, TreeNode>) {
  const tags = new Set<string>();
  for (const n of tree.values()) {
    const matches = (n.content + " " + (n.note ?? "")).matchAll(
      /(^|\s)#([\p{L}\p{N}_-]+)/gu,
    );
    for (const m of matches) tags.add(m[2]);
  }
  return [...tags].sort();
}

export function findAllMentions(tree: Map<string, TreeNode>) {
  const mentions = new Set<string>();
  for (const n of tree.values()) {
    const matches = (n.content + " " + (n.note ?? "")).matchAll(
      /(^|\s)@([\p{L}\p{N}_-]+)/gu,
    );
    for (const m of matches) mentions.add(m[2]);
  }
  return [...mentions].sort();
}
