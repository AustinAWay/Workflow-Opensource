"use client";

import { Command } from "cmdk";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowRightToLine, FileText, Hash } from "lucide-react";
import { useAppShell } from "./app-shell";
import { getPath, type TreeNode } from "@/lib/outliner/tree";
import { stripHtml } from "@/lib/outliner/sanitize";

/**
 * Cmd+K palette — fuzzy-searches the loaded tree client-side.
 *
 * Accepts an optional `tree` so it can render either:
 *   - mounted with no tree (no-op until a tree shows up); or
 *   - mounted from inside Workspace, with the full tree to search.
 */
export function JumpPalette({ tree }: { tree?: Map<string, TreeNode> }) {
  const { jumpOpen, setJumpOpen } = useAppShell();
  const [query, setQuery] = useState("");
  const router = useRouter();

  // Flatten every node + its breadcrumb path for fuzzy matching.
  const items = useMemo(() => {
    if (!tree) return [] as { id: string; content: string; path: string }[];
    const out: { id: string; content: string; path: string }[] = [];
    for (const node of tree.values()) {
      if (!node.parentId) continue; // skip workspace root
      const path = getPath(tree, node.id);
      const breadcrumb = path
        .slice(0, -1)
        .map((p) => stripHtml(p.content) || "Untitled")
        .join(" › ");
      out.push({
        id: node.id,
        content: stripHtml(node.content) || "Untitled",
        path: breadcrumb,
      });
    }
    return out;
  }, [tree]);

  const tagItems = useMemo(() => {
    const q = query.replace(/^#/, "").toLowerCase();
    const seen = new Set<string>();
    for (const i of items) {
      for (const t of i.content.matchAll(/#([\p{L}\p{N}_\-]+)/gu)) {
        seen.add(t[1]);
      }
    }
    return [...seen].filter((t) => t.toLowerCase().includes(q)).slice(0, 5);
  }, [items, query]);

  return (
    <Dialog.Root open={jumpOpen} onOpenChange={setJumpOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/40 z-40" />
        <Dialog.Content className="fixed left-1/2 top-[18%] -translate-x-1/2 z-50 w-full max-w-md rounded-lg border bg-popover shadow-xl overflow-hidden">
          <Dialog.Title className="sr-only">Jump to bullet</Dialog.Title>
          <Command shouldFilter>
            <Command.Input
              autoFocus
              value={query}
              onValueChange={setQuery}
              placeholder="Jump to bullet…"
            />
            <Command.List className="max-h-[320px] overflow-y-auto p-1">
              <Command.Empty className="px-3 py-6 text-sm text-muted-foreground text-center">
                Nothing found.
              </Command.Empty>
              {items.length > 0 && (
                <Command.Group heading="Bullets">
                  {items.slice(0, 200).map((it) => (
                    <Command.Item
                      key={it.id}
                      value={`${it.content} ${it.path}`}
                      onSelect={() => {
                        router.push(`/${it.id}`);
                        setJumpOpen(false);
                      }}
                    >
                      <FileText className="size-3.5 text-muted-foreground" />
                      <div className="flex flex-col min-w-0">
                        <span className="truncate">{it.content}</span>
                        {it.path && (
                          <span className="text-xs text-muted-foreground truncate">
                            {it.path}
                          </span>
                        )}
                      </div>
                      <ArrowRightToLine className="ml-auto size-3 text-muted-foreground" />
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
              {tagItems.length > 0 && (
                <Command.Group heading="Tags">
                  {tagItems.map((t) => (
                    <Command.Item
                      key={t}
                      value={`#${t}`}
                      onSelect={() => {
                        window.dispatchEvent(
                          new CustomEvent("bl:filter", {
                            detail: { query: `#${t}` },
                          }),
                        );
                        setJumpOpen(false);
                      }}
                    >
                      <Hash className="size-3.5 text-muted-foreground" />#{t}
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
            </Command.List>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
