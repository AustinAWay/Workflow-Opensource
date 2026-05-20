import { AppShell } from "@/components/chrome/app-shell";
import { Workspace } from "@/components/outline/workspace";

/**
 * Workspace root — renders the outline from the very top.
 * All state lives in the browser (IndexedDB-backed Yjs doc).
 */
export default function HomePage() {
  return (
    <AppShell>
      <Workspace zoomedNodeId={null} />
    </AppShell>
  );
}
