"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Bell,
  FolderKanban,
  Home,
  ListTodo,
  LogOut,
  PanelLeftClose,
  Settings,
  Sparkles,
  StickyNote,
} from "lucide-react";

function NavLink({
  href,
  children,
  onClick,
  active,
}: {
  href: string;
  children: React.ReactNode;
  onClick?: () => void;
  active?: boolean;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-all duration-200",
        active
          ? "bg-[var(--accent-dim)] text-[var(--foreground)] shadow-[inset_3px_0_0_0_var(--accent)]"
          : "text-[var(--muted-foreground)] hover:bg-[var(--splash-dim)] hover:text-[var(--foreground)]"
      )}
    >
      {children}
    </Link>
  );
}

export function LeftNav({
  onNavigate,
  onClose,
}: {
  onNavigate?: () => void;
  onClose?: () => void;
}) {
  const pathname = usePathname();
  const [projects, setProjects] = useState<{ id: string; title: string }[]>(
    []
  );

  useEffect(() => {
    let cancelled = false;
    fetch("/api/projects")
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && Array.isArray(data)) setProjects(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  const projectMatch = pathname.match(/^\/project\/([^/]+)/);
  const projectId = projectMatch?.[1];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center justify-between border-b border-[var(--border)] px-3 py-3">
        <span className="font-display text-sm font-semibold tracking-tight">
          Menu
        </span>
        {onClose ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="shrink-0 text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            onClick={onClose}
            aria-label="Close sidebar"
          >
            <PanelLeftClose className="h-5 w-5" />
          </Button>
        ) : null}
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
      <p className="mb-4 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--muted-foreground)]">
        Navigate
      </p>
      <nav className="flex flex-col gap-0.5">
        <NavLink
          href="/"
          onClick={onNavigate}
          active={pathname === "/"}
        >
          <Home className="h-4 w-4" />
          Home
        </NavLink>
        <NavLink
          href="/assistant"
          onClick={onNavigate}
          active={pathname.startsWith("/assistant")}
        >
          <Sparkles className="h-4 w-4" />
          Assistant
        </NavLink>
        <NavLink
          href="/settings"
          onClick={onNavigate}
          active={pathname.startsWith("/settings")}
        >
          <Settings className="h-4 w-4" />
          Profile & settings
        </NavLink>
      </nav>

      <div className="my-6 h-px bg-gradient-to-r from-transparent via-[var(--accent)]/25 to-transparent" />

      <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--muted-foreground)]">
        Projects
      </p>
      <div className="flex max-h-40 flex-col gap-0.5 overflow-y-auto">
        {projects?.map((p) => (
          <NavLink
            key={p.id}
            href={`/project/${p.id}`}
            onClick={onNavigate}
            active={projectId === p.id}
          >
            <FolderKanban className="h-4 w-4 shrink-0" />
            <span className="truncate">{p.title}</span>
          </NavLink>
        ))}
        {!projects?.length && (
          <p className="px-3 py-2 text-xs text-[var(--muted-foreground)]">
            No projects yet
          </p>
        )}
      </div>

      {projectId && (
        <>
          <div className="my-6 h-px bg-gradient-to-r from-transparent via-[var(--accent)]/25 to-transparent" />
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--muted-foreground)]">
            In this project
          </p>
          <nav className="flex flex-col gap-0.5">
            <NavLink
              href={`/project/${projectId}/tasks`}
              onClick={onNavigate}
              active={pathname.includes("/tasks")}
            >
              <ListTodo className="h-4 w-4" />
              Tasks
            </NavLink>
            <NavLink
              href={`/project/${projectId}/notes`}
              onClick={onNavigate}
              active={pathname.includes("/notes")}
            >
              <StickyNote className="h-4 w-4" />
              Notes
            </NavLink>
            <NavLink
              href={`/project/${projectId}/reminders`}
              onClick={onNavigate}
              active={pathname.includes("/reminders")}
            >
              <Bell className="h-4 w-4" />
              Reminders
            </NavLink>
          </nav>
        </>
      )}
        </div>

        <div className="shrink-0 border-t border-[var(--border)] p-4">
        <Button
          type="button"
          variant="outline"
          className="w-full justify-start gap-2"
          onClick={() => signOut({ callbackUrl: "/login" })}
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </Button>
        </div>
      </div>
    </div>
  );
}
