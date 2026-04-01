"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { WorkspaceAssistantPanel } from "@/components/workspace-assistant-panel";
import { cn } from "@/lib/utils";

export function AssistantDock() {
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);

  if (pathname.startsWith("/assistant")) {
    return null;
  }

  return (
    <>
      <Button
        type="button"
        size="icon"
        className={cn(
          "fixed bottom-5 right-5 z-50 h-14 w-14 rounded-full shadow-lg",
          "border border-[var(--accent)]/30 bg-[var(--card)] text-[var(--accent)]",
          "hover:bg-[var(--accent-dim)] hover:text-[var(--foreground)]",
          "md:bottom-6 md:right-6"
        )}
        aria-label="Open workspace assistant"
        onClick={() => setOpen(true)}
      >
        <Sparkles className="h-6 w-6" />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className={cn(
            "fixed left-4 right-4 top-[8vh] max-h-[min(84vh,760px)] w-auto max-w-none translate-x-0 translate-y-0 gap-0 overflow-hidden p-0 sm:left-auto sm:right-6 sm:top-auto sm:bottom-6 sm:max-h-[min(88vh,720px)] sm:w-[min(100vw-3rem,440px)]",
            "flex flex-col border-[var(--border)] bg-[var(--card)] shadow-xl"
          )}
        >
          <DialogHeader className="shrink-0 space-y-0 border-b border-[var(--border)]/70 px-4 py-3 pr-12 text-left">
            <DialogTitle className="font-display text-base">
              Workspace assistant
            </DialogTitle>
            <p className="text-xs text-[var(--muted-foreground)]">
              Claude Haiku · this page, one project, or all workspaces
            </p>
          </DialogHeader>
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-3 pb-3 pt-2">
            <WorkspaceAssistantPanel variant="drawer" pathname={pathname} />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
