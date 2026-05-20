import { AppShell } from "@/components/chrome/app-shell";
import { Workspace } from "@/components/outline/workspace";

interface Params {
  params: Promise<{ nodeId: string }>;
}

/**
 * Zoomed view — focuses the outline on the subtree rooted at `nodeId`.
 * The id is opaque (UUID generated when the bullet was created).
 */
export default async function NodePage({ params }: Params) {
  const { nodeId } = await params;
  return (
    <AppShell>
      <Workspace zoomedNodeId={nodeId} />
    </AppShell>
  );
}
