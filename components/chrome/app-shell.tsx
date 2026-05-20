"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { TopBar } from "./topbar";
import { SettingsDialog } from "./settings-dialog";

/**
 * Brainlift app shell — a thin frame that holds the outline and exposes
 * search / completed-filter / dialog open state to its children via
 * `useAppShell()`. No auth, no sidebar, no sync.
 */

export const WORKSPACE_DOC_ID = "workspace";

interface AppShellContextValue {
  docId: string;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  hideCompleted: boolean;
  setHideCompleted: (v: boolean) => void;
  jumpOpen: boolean;
  setJumpOpen: (v: boolean) => void;
  settingsOpen: boolean;
  setSettingsOpen: (v: boolean) => void;
}

const AppShellContext = createContext<AppShellContextValue | null>(null);

export function useAppShell() {
  const ctx = useContext(AppShellContext);
  if (!ctx) throw new Error("useAppShell must be used within <AppShell>");
  return ctx;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [hideCompleted, setHideCompleted] = useState(false);
  const [jumpOpen, setJumpOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Allow inline tag/mention clicks to drive the global filter.
  useEffect(() => {
    const onFilter = (e: Event) => {
      const det = (e as CustomEvent<{ query: string }>).detail;
      if (det?.query != null) setSearchQuery(det.query);
    };
    window.addEventListener("bl:filter", onFilter);
    return () => window.removeEventListener("bl:filter", onFilter);
  }, []);

  const value = useMemo<AppShellContextValue>(
    () => ({
      docId: WORKSPACE_DOC_ID,
      searchQuery,
      setSearchQuery,
      hideCompleted,
      setHideCompleted,
      jumpOpen,
      setJumpOpen,
      settingsOpen,
      setSettingsOpen,
    }),
    [searchQuery, hideCompleted, jumpOpen, settingsOpen],
  );

  return (
    <AppShellContext.Provider value={value}>
      <div className="flex flex-col h-screen w-screen overflow-hidden bg-background text-foreground">
        <TopBar />
        <main className="flex-1 min-h-0 overflow-y-auto">{children}</main>
      </div>
      <SettingsDialog />
    </AppShellContext.Provider>
  );
}
