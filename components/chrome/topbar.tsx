"use client";

import { useEffect, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Home,
  Search,
  Settings,
} from "lucide-react";
import { useAppShell } from "./app-shell";
import { cn } from "@/lib/utils";

/**
 * Minimal chrome: back/forward + home + search + completed-filter + settings.
 * `Esc` focuses (or clears) the search box; `⌘K` opens the jump palette.
 */
export function TopBar() {
  const router = useRouter();
  const pathname = usePathname();
  const {
    searchQuery,
    setSearchQuery,
    hideCompleted,
    setHideCompleted,
    setSettingsOpen,
    setJumpOpen,
  } = useAppShell();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (document.activeElement === inputRef.current) {
          inputRef.current?.blur();
          setSearchQuery("");
        } else {
          inputRef.current?.focus();
        }
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setJumpOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setSearchQuery, setJumpOpen]);

  const atHome = pathname === "/";

  return (
    <header className="h-12 shrink-0 flex items-center gap-1.5 px-3 border-b bg-background">
      <button
        onClick={() => router.back()}
        className="size-7 rounded-md hover:bg-accent flex items-center justify-center"
        aria-label="Back"
      >
        <ArrowLeft className="size-4" />
      </button>
      <button
        onClick={() => router.forward()}
        className="size-7 rounded-md hover:bg-accent flex items-center justify-center"
        aria-label="Forward"
      >
        <ArrowRight className="size-4" />
      </button>
      <button
        onClick={() => router.push("/")}
        disabled={atHome}
        className={cn(
          "size-7 rounded-md hover:bg-accent flex items-center justify-center",
          "disabled:opacity-40 disabled:cursor-default",
        )}
        aria-label="Home"
      >
        <Home className="size-4" />
      </button>

      <div className="ml-3 flex-1 max-w-xl relative">
        <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          ref={inputRef}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search (Esc)"
          className="w-full h-7 rounded-md bg-muted/50 pl-7 pr-2 text-sm outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      <div className="ml-auto flex items-center gap-1">
        <button
          onClick={() => setJumpOpen(true)}
          className="hidden md:inline-flex h-7 px-2 items-center gap-1.5 rounded-md hover:bg-accent text-xs text-muted-foreground"
          title="Jump to bullet (⌘K)"
        >
          <kbd className="font-mono">⌘K</kbd>
        </button>
        <button
          onClick={() => setHideCompleted(!hideCompleted)}
          className={cn(
            "size-7 rounded-md flex items-center justify-center hover:bg-accent",
            hideCompleted && "bg-accent",
          )}
          title={hideCompleted ? "Show completed" : "Hide completed"}
        >
          <CheckCircle2 className="size-4" />
        </button>
        <button
          onClick={() => setSettingsOpen(true)}
          className="size-7 rounded-md hover:bg-accent flex items-center justify-center"
          title="Keyboard shortcuts"
        >
          <Settings className="size-4" />
        </button>
      </div>
    </header>
  );
}
