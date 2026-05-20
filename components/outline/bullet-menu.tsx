"use client";

import { useState } from "react";
import {
  MoreHorizontal,
  Check,
  CheckSquare,
  Copy,
  Heading1,
  Heading2,
  Link2,
  List,
  StickyNote,
  Trash2,
  ZoomIn,
} from "lucide-react";
import * as DM from "@radix-ui/react-dropdown-menu";
import { toast } from "sonner";
import type { TreeNode } from "@/lib/outliner/tree";
import type { OutlineCommands } from "./use-outline-commands";

interface Props {
  node: TreeNode;
  tree: Map<string, TreeNode>;
  cmds: OutlineCommands;
  onZoom: () => void;
}

/**
 * Hover-revealed bullet menu, modeled after Workflowy's. Kept intentionally
 * small — power commands live in the slash menu (`/`).
 */
export function BulletMenu({ node, cmds, onZoom }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <DM.Root open={open} onOpenChange={setOpen}>
      <DM.Trigger asChild>
        <button
          className="bl-kebab"
          aria-label="Bullet menu"
          onClick={(e) => e.stopPropagation()}
        >
          <MoreHorizontal className="size-3.5" />
        </button>
      </DM.Trigger>
      <DM.Portal>
        <DM.Content
          align="start"
          side="bottom"
          sideOffset={4}
          className="z-50 w-[220px] rounded-lg border bg-popover p-1 shadow-lg text-sm animate-fade-in"
        >
          <Item
            icon={<ZoomIn className="size-3.5" />}
            onSelect={onZoom}
            shortcut="⌘."
          >
            Zoom in
          </Item>
          <Item
            icon={<Check className="size-3.5" />}
            onSelect={() => cmds.toggleCompleted(node.id)}
            shortcut="⌘⏎"
          >
            {node.completed ? "Uncomplete" : "Complete"}
          </Item>
          <Item
            icon={<StickyNote className="size-3.5" />}
            onSelect={() => {
              cmds.setNote(node.id, node.note || "");
              window.dispatchEvent(
                new CustomEvent("bl:focus-note", {
                  detail: { nodeId: node.id },
                }),
              );
            }}
            shortcut="⇧⏎"
          >
            Add note
          </Item>
          <Item
            icon={<Copy className="size-3.5" />}
            onSelect={() => cmds.duplicateNode(node.id)}
            shortcut="⌘⇧D"
          >
            Duplicate
          </Item>

          <Sep />

          <Item
            icon={<List className="size-3.5" />}
            onSelect={() => cmds.setNodeType(node.id, "bullet")}
          >
            Bullet
          </Item>
          <Item
            icon={<CheckSquare className="size-3.5" />}
            onSelect={() => cmds.setNodeType(node.id, "todo")}
          >
            Todo
          </Item>
          <Item
            icon={<Heading1 className="size-3.5" />}
            onSelect={() => cmds.setNodeType(node.id, "h1")}
          >
            Heading 1
          </Item>
          <Item
            icon={<Heading2 className="size-3.5" />}
            onSelect={() => cmds.setNodeType(node.id, "h2")}
          >
            Heading 2
          </Item>

          <Sep />

          <Item
            icon={<Link2 className="size-3.5" />}
            onSelect={() => {
              cmds.copyInternalLink(node.id);
              toast.success("Link copied");
            }}
          >
            Copy link
          </Item>

          <Sep />

          <Item
            icon={<Trash2 className="size-3.5" />}
            onSelect={() => cmds.deleteNode(node.id)}
            destructive
            shortcut="⌘⇧⌫"
          >
            Delete
          </Item>
        </DM.Content>
      </DM.Portal>
    </DM.Root>
  );
}

function Sep() {
  return <DM.Separator className="my-1 h-px bg-border" />;
}

function Item({
  icon,
  onSelect,
  destructive,
  shortcut,
  children,
}: {
  icon: React.ReactNode;
  onSelect: () => void;
  destructive?: boolean;
  shortcut?: string;
  children: React.ReactNode;
}) {
  return (
    <DM.Item
      onSelect={onSelect}
      className={
        "flex items-center gap-2 px-2 py-1.5 rounded cursor-pointer outline-none data-[highlighted]:bg-accent " +
        (destructive ? "text-red-600" : "text-foreground")
      }
    >
      <span className="size-4 shrink-0 inline-flex items-center justify-center">
        {icon}
      </span>
      <span className="flex-1 truncate">{children}</span>
      {shortcut && (
        <span className="font-mono text-[10px] text-muted-foreground">
          {shortcut}
        </span>
      )}
    </DM.Item>
  );
}
