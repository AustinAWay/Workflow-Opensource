import * as Y from "yjs";

/**
 * Brainlift Yjs schema
 * ====================
 *
 * Top-level Y.Doc holds:
 *   doc.getMap("meta")  — workspace-level fields (title, createdAt, …)
 *   doc.getMap("nodes") — Map<nodeId, Y.Map<NodeFields>>
 *
 * Each node Y.Map has the following fields:
 *   id          : string       (matches the key)
 *   parentId    : string|null  (null = workspace root)
 *   position    : string       (fractional index for sibling order)
 *   content     : string       (sanitized HTML — inline marks only)
 *   note        : string       (optional note text/HTML)
 *   collapsed   : boolean
 *   completed   : boolean
 *   mirrorOf    : string|null  (id of source node when this is a mirror)
 *   nodeType    : NodeType
 *   createdAt   : number       (epoch ms)
 *   createdBy   : string
 *   updatedAt   : number
 */

export type NodeType =
  | "bullet"
  | "numbered"
  | "todo"
  | "quote"
  | "h1"
  | "h2"
  | "h3"
  | "paragraph"
  | "board"
  | "dashboard"
  | "code";

export interface NodeData {
  id: string;
  parentId: string | null;
  position: string;
  content: string;
  note: string;
  collapsed: boolean;
  completed: boolean;
  mirrorOf: string | null;
  nodeType: NodeType;
  createdAt: number;
  createdBy: string;
  updatedAt: number;
}

export const NODE_MAP_KEY = "nodes";
export const META_MAP_KEY = "meta";

export function getNodesMap(doc: Y.Doc): Y.Map<Y.Map<unknown>> {
  return doc.getMap(NODE_MAP_KEY) as Y.Map<Y.Map<unknown>>;
}

export function getMetaMap(doc: Y.Doc) {
  return doc.getMap(META_MAP_KEY);
}

export function readNode(nodeMap: Y.Map<unknown>): NodeData {
  return {
    id: nodeMap.get("id") as string,
    parentId: (nodeMap.get("parentId") as string | null) ?? null,
    position: (nodeMap.get("position") as string) ?? "a0",
    content: (nodeMap.get("content") as string) ?? "",
    note: (nodeMap.get("note") as string) ?? "",
    collapsed: Boolean(nodeMap.get("collapsed")),
    completed: Boolean(nodeMap.get("completed")),
    mirrorOf: (nodeMap.get("mirrorOf") as string | null) ?? null,
    nodeType: ((nodeMap.get("nodeType") as NodeType) ?? "bullet") as NodeType,
    createdAt: (nodeMap.get("createdAt") as number) ?? Date.now(),
    createdBy: (nodeMap.get("createdBy") as string) ?? "",
    updatedAt: (nodeMap.get("updatedAt") as number) ?? Date.now(),
  };
}

export function writeNode(
  nodes: Y.Map<Y.Map<unknown>>,
  data: Partial<NodeData> & Pick<NodeData, "id">,
) {
  const existing = nodes.get(data.id);
  if (existing) {
    existing.doc?.transact(() => {
      for (const [k, v] of Object.entries(data)) {
        existing.set(k, v as unknown);
      }
      existing.set("updatedAt", Date.now());
    });
    return existing;
  }
  const m = new Y.Map();
  for (const [k, v] of Object.entries(data)) {
    m.set(k, v as unknown);
  }
  if (!data.createdAt) m.set("createdAt", Date.now());
  if (!data.updatedAt) m.set("updatedAt", Date.now());
  nodes.set(data.id, m);
  return m;
}

/**
 * `createdBy` is a free-form provenance string — Brainlift is local-only,
 * so the default is just `"local"`. Multi-user setups can pass anything here.
 */
export const LOCAL_USER = "local";

export function ensureWorkspaceRoot(doc: Y.Doc, userId: string = LOCAL_USER) {
  const nodes = getNodesMap(doc);
  const meta = getMetaMap(doc);
  if (!meta.get("rootId")) {
    const rootId = crypto.randomUUID();
    doc.transact(() => {
      writeNode(nodes, {
        id: rootId,
        parentId: null,
        position: "a0",
        content: "Home",
        note: "",
        collapsed: false,
        completed: false,
        mirrorOf: null,
        nodeType: "bullet",
        createdAt: Date.now(),
        updatedAt: Date.now(),
        createdBy: userId,
      });
      meta.set("rootId", rootId);
      meta.set("title", "Home");
    });
    return rootId;
  }
  return meta.get("rootId") as string;
}

export function newId() {
  return crypto.randomUUID();
}
