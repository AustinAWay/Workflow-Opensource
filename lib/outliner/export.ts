import * as Y from "yjs";
import { getNodesMap, readNode, type NodeData } from "@/lib/yjs/doc";
import { comparePos } from "./position";
import { stripHtml } from "./sanitize";

/**
 * Pure client-side exporters. Walks the Yjs doc once and serializes the
 * full tree into one of three formats. No network calls.
 */

interface TreeRow extends NodeData {
  children: TreeRow[];
}

function buildTree(doc: Y.Doc): TreeRow[] {
  const nodes = getNodesMap(doc);
  const map = new Map<string, TreeRow>();
  nodes.forEach((m) => {
    const n = readNode(m);
    map.set(n.id, { ...n, children: [] });
  });
  const roots: TreeRow[] = [];
  for (const node of map.values()) {
    if (node.parentId && map.has(node.parentId)) {
      map.get(node.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  const sortRec = (arr: TreeRow[]) => {
    arr.sort((a, b) => comparePos(a.position, b.position));
    arr.forEach((n) => sortRec(n.children));
  };
  sortRec(roots);
  return roots;
}

export function exportPlainText(doc: Y.Doc): string {
  const lines: string[] = [];
  const walk = (n: TreeRow, depth: number) => {
    const indent = "  ".repeat(depth);
    const text = stripHtml(n.content);
    const bullet = n.nodeType === "todo" ? (n.completed ? "[x]" : "[ ]") : "-";
    lines.push(`${indent}${bullet} ${text}`);
    if (n.note) {
      lines.push(`${indent}  ${stripHtml(n.note)}`);
    }
    n.children.forEach((c) => walk(c, depth + 1));
  };
  buildTree(doc).forEach((r) => walk(r, 0));
  return lines.join("\n");
}

export function exportJson(doc: Y.Doc): string {
  return JSON.stringify(buildTree(doc), null, 2);
}

export function exportOpml(doc: Y.Doc): string {
  const esc = (s: string) =>
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  const walk = (n: TreeRow, depth: number): string => {
    const text = esc(stripHtml(n.content));
    const note = n.note ? ` _note="${esc(stripHtml(n.note))}"` : "";
    const pad = "  ".repeat(depth + 2);
    if (n.children.length === 0)
      return `${pad}<outline text="${text}"${note} />\n`;
    let s = `${pad}<outline text="${text}"${note}>\n`;
    for (const c of n.children) s += walk(c, depth + 1);
    s += `${pad}</outline>\n`;
    return s;
  };
  let body = "";
  buildTree(doc).forEach((r) => (body += walk(r, 0)));
  return `<?xml version="1.0" encoding="UTF-8"?>
<opml version="2.0">
  <head><title>Brainlift export</title></head>
  <body>
${body}  </body>
</opml>`;
}

/**
 * Trigger a browser download. Safe to call from a click handler only.
 */
export function downloadText(filename: string, body: string, mime: string) {
  const blob = new Blob([body], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
