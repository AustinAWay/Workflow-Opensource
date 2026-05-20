"use client";

import Link from "next/link";
import { ChevronRight, Home } from "lucide-react";
import { getPath, type TreeNode } from "@/lib/outliner/tree";
import { stripHtml } from "@/lib/outliner/sanitize";

export function Breadcrumbs({
  tree,
  activeNodeId,
}: {
  tree: Map<string, TreeNode>;
  activeNodeId: string;
}) {
  const path = getPath(tree, activeNodeId);
  const isHome = path.length <= 1;
  if (isHome) {
    return null;
  }
  const trail = path.slice(0, -1);
  const current = path[path.length - 1];
  return (
    <div className="flex items-center gap-1 text-xs text-muted-foreground mb-2 flex-wrap">
      <Link
        href="/"
        className="inline-flex items-center gap-1 hover:text-foreground"
      >
        <Home className="size-3" /> Home
      </Link>
      {trail.map((n) => (
        <span key={n.id} className="inline-flex items-center gap-1">
          <ChevronRight className="size-3" />
          <Link
            href={`/${n.id}`}
            className="hover:text-foreground truncate max-w-[200px]"
          >
            {stripHtml(n.content) || "Untitled"}
          </Link>
        </span>
      ))}
      <ChevronRight className="size-3" />
      <span className="text-foreground font-medium truncate max-w-[260px]">
        {stripHtml(current?.content ?? "") || "Untitled"}
      </span>
    </div>
  );
}
