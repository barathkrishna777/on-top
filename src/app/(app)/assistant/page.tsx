"use client";

import { usePathname } from "next/navigation";
import { WorkspaceAssistantPanel } from "@/components/workspace-assistant-panel";

export default function AssistantPage() {
  const pathname = usePathname() ?? "/";

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 pb-8">
      <div>
        <h1 className="font-display text-3xl font-semibold">Workspace assistant</h1>
        <p className="mt-1 text-sm text-[var(--muted-foreground)]">
          Claude Haiku answers with retrieval over your projects, tasks, notes,
          reminders, comments, and calendar. Choose whether to focus on{" "}
          <strong>this page</strong>, <strong>one project</strong>, or{" "}
          <strong>all workspaces</strong>.
        </p>
      </div>

      <WorkspaceAssistantPanel variant="page" pathname={pathname} />
    </div>
  );
}
