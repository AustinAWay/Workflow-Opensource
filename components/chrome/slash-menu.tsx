"use client";

import { Command } from "cmdk";
import { useEffect, useRef, useState } from "react";
import {
  CheckSquare,
  Copy,
  Heading1,
  Heading2,
  Link2,
  List,
  ListOrdered,
  Pilcrow,
  Quote,
  Repeat,
  SortAsc,
  SortDesc,
  StickyNote,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { TreeNode } from "@/lib/outliner/tree";
import type { OutlineCommands } from "@/components/outline/use-outline-commands";

/**
 * Inline `/` command menu — appears at the caret while editing a bullet.
 * Selecting a command strips the trailing `/...` token from the node's
 * content and applies the command.
 */

interface SlashState {
  nodeId: string;
  rect: DOMRect;
  query: string;
}

export function SlashMenu({
  state,
  tree,
  cmds,
  close,
}: {
  state: SlashState;
  tree: Map<string, TreeNode>;
  cmds: OutlineCommands;
  close: () => void;
}) {
  const [query, setQuery] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
    };
    document.addEventListener("mousedown", onClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [close]);

  const left = Math.min(window.innerWidth - 280, state.rect.left);
  const top = state.rect.bottom + 4;

  const node = tree.get(state.nodeId);
  if (!node) return null;

  const removeSlashFromContent = () => {
    const text = node.content;
    const idx = text.lastIndexOf("/");
    if (idx === -1) return;
    const stripped = text.slice(0, idx).replace(/\s+$/, "");
    if (stripped !== text) cmds.setContent(node.id, stripped);
  };

  const select = (fn: () => void) => () => {
    removeSlashFromContent();
    fn();
    close();
  };

  return (
    <div
      ref={ref}
      className="fixed z-50 w-[280px] rounded-md border bg-popover shadow-xl overflow-hidden"
      style={{ left, top }}
    >
      <Command shouldFilter>
        <Command.Input
          autoFocus
          value={query}
          onValueChange={setQuery}
          placeholder="Type a command…"
        />
        <Command.List className="max-h-[320px] overflow-y-auto p-1">
          <Command.Empty className="px-3 py-4 text-xs text-muted-foreground text-center">
            No commands.
          </Command.Empty>

          <Command.Group heading="Turn into">
            <SItem
              icon={<List className="size-3.5" />}
              onSelect={select(() => cmds.setNodeType(node.id, "bullet"))}
            >
              Bullet
            </SItem>
            <SItem
              icon={<ListOrdered className="size-3.5" />}
              onSelect={select(() => cmds.setNodeType(node.id, "numbered"))}
            >
              Numbered
            </SItem>
            <SItem
              icon={<CheckSquare className="size-3.5" />}
              onSelect={select(() => cmds.setNodeType(node.id, "todo"))}
            >
              Todo
            </SItem>
            <SItem
              icon={<Heading1 className="size-3.5" />}
              onSelect={select(() => cmds.setNodeType(node.id, "h1"))}
            >
              Heading 1
            </SItem>
            <SItem
              icon={<Heading2 className="size-3.5" />}
              onSelect={select(() => cmds.setNodeType(node.id, "h2"))}
            >
              Heading 2
            </SItem>
            <SItem
              icon={<Pilcrow className="size-3.5" />}
              onSelect={select(() => cmds.setNodeType(node.id, "paragraph"))}
            >
              Paragraph
            </SItem>
            <SItem
              icon={<Quote className="size-3.5" />}
              onSelect={select(() => cmds.setNodeType(node.id, "quote"))}
            >
              Quote
            </SItem>
          </Command.Group>

          <Command.Group heading="Actions">
            <SItem
              icon={<StickyNote className="size-3.5" />}
              onSelect={select(() => {
                cmds.setNote(node.id, node.note || "");
                window.dispatchEvent(
                  new CustomEvent("bl:focus-note", {
                    detail: { nodeId: node.id },
                  }),
                );
              })}
            >
              Add note
            </SItem>
            <SItem
              icon={<CheckSquare className="size-3.5" />}
              onSelect={select(() => cmds.toggleCompleted(node.id))}
            >
              {node.completed ? "Uncomplete" : "Complete"}
            </SItem>
            <SItem
              icon={<Copy className="size-3.5" />}
              onSelect={select(() => cmds.duplicateNode(node.id))}
            >
              Duplicate
            </SItem>
            <SItem
              icon={<Link2 className="size-3.5" />}
              onSelect={select(() => {
                cmds.copyInternalLink(node.id);
                toast.success("Link copied");
              })}
            >
              Copy link
            </SItem>
            <SItem
              icon={<Repeat className="size-3.5" />}
              onSelect={select(() => {
                if (!node.parentId) return;
                cmds.createMirror(node.id, { parentId: node.parentId });
              })}
            >
              Mirror
            </SItem>
            <SItem
              icon={<SortAsc className="size-3.5" />}
              onSelect={select(() => cmds.sortChildrenAlpha(node.id, "asc"))}
            >
              Sort A–Z
            </SItem>
            <SItem
              icon={<SortDesc className="size-3.5" />}
              onSelect={select(() => cmds.sortChildrenAlpha(node.id, "desc"))}
            >
              Sort Z–A
            </SItem>
            <SItem
              icon={<Trash2 className="size-3.5 text-red-500" />}
              onSelect={select(() => cmds.deleteNode(node.id))}
            >
              Delete
            </SItem>
          </Command.Group>
        </Command.List>
      </Command>
    </div>
  );
}

function SItem({
  icon,
  onSelect,
  children,
}: {
  icon: React.ReactNode;
  onSelect: () => void;
  children: React.ReactNode;
}) {
  return (
    <Command.Item onSelect={onSelect}>
      {icon}
      <span>{children}</span>
    </Command.Item>
  );
}
