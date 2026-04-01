"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { LeftNav } from "@/components/left-nav";
import { CalendarPanel } from "@/components/calendar-panel";
import { AssistantDock } from "@/components/assistant-dock";
import { OpenCalendarProvider } from "@/components/open-calendar-context";
import { Button } from "@/components/ui/button";
import { Calendar, Menu, PanelLeftClose } from "lucide-react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { cn } from "@/lib/utils";

const STORAGE_LEFT = "ontop-left-nav";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [leftOpen, setLeftOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const calendarFocusRef = useRef<Date | undefined>(undefined);

  const openCalendar = useCallback((opts?: { focusDate?: Date }) => {
    if (opts?.focusDate) calendarFocusRef.current = opts.focusDate;
    setCalendarOpen(true);
  }, []);

  useEffect(() => {
    setHydrated(true);
    const stored = localStorage.getItem(STORAGE_LEFT);
    if (stored === "open") setLeftOpen(true);
    else if (stored === "closed") setLeftOpen(false);
    else setLeftOpen(pathname !== "/");
  }, [pathname]);

  const toggleLeft = useCallback(() => {
    setLeftOpen((o) => {
      const next = !o;
      localStorage.setItem(STORAGE_LEFT, next ? "open" : "closed");
      return next;
    });
  }, []);

  return (
    <OpenCalendarProvider value={openCalendar}>
    <div className="relative flex min-h-screen flex-1">
      {/* Left overlay rail */}
      <div
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-[var(--border)] bg-[var(--card)] transition-transform duration-300 ease-out md:w-64",
          leftOpen ? "translate-x-0" : "-translate-x-full"
        )}
        aria-hidden={!leftOpen}
      >
        <LeftNav
          onClose={() => {
            setLeftOpen(false);
            localStorage.setItem(STORAGE_LEFT, "closed");
          }}
          onNavigate={() => {
            if (window.innerWidth < 768) {
              setLeftOpen(false);
              localStorage.setItem(STORAGE_LEFT, "closed");
            }
          }}
        />
      </div>

      {leftOpen && (
        <button
          type="button"
          className="fixed inset-0 z-[35] bg-black/50 md:left-64 md:bg-black/30"
          aria-label="Close menu"
          onClick={() => {
            setLeftOpen(false);
            localStorage.setItem(STORAGE_LEFT, "closed");
          }}
        />
      )}

      <div
        className={cn(
          "flex min-h-screen flex-1 flex-col transition-[padding] duration-300 ease-out",
          leftOpen && "md:pl-64"
        )}
      >
        <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b border-[var(--border)] bg-[var(--background)]/90 px-3 shadow-[0_12px_40px_-24px_var(--accent-glow),0_1px_0_0_var(--accent-dim)] backdrop-blur-md md:px-5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="shrink-0"
            onClick={toggleLeft}
            aria-label={leftOpen ? "Close sidebar" : "Open sidebar"}
          >
            {leftOpen ? (
              <PanelLeftClose className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </Button>
          <Link
            href="/"
            className="font-display text-lg font-semibold tracking-tight text-[var(--foreground)] transition-colors duration-200 hover:text-[var(--accent)]"
          >
            On Top
          </Link>
          <nav
            className="hidden items-center gap-0.5 sm:flex"
            aria-label="Quick navigation"
          >
            <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" asChild>
              <Link href="/">Home</Link>
            </Button>
            <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" asChild>
              <Link href="/assistant">Assistant</Link>
            </Button>
            <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" asChild>
              <Link href="/settings">Settings</Link>
            </Button>
          </nav>
          <span className="flex-1" />
          <span className="hidden truncate text-sm text-[var(--muted-foreground)] sm:inline">
            {session?.user?.email}
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="shrink-0"
            aria-label="Open calendar"
            onClick={() => setCalendarOpen(true)}
          >
            <Calendar className="h-5 w-5" />
          </Button>
        </header>

        <main className="flex-1 px-4 py-8 md:px-8">{children}</main>
      </div>

      <CalendarPanel
        open={calendarOpen}
        onOpenChange={setCalendarOpen}
        focusTriggerRef={calendarFocusRef}
      />

      <AssistantDock />

      {/* Edge affordance when left closed (desktop) */}
      {!leftOpen && hydrated && (
        <button
          type="button"
          className="fixed bottom-6 left-0 z-10 hidden h-24 w-2 rounded-r-md bg-gradient-to-b from-[var(--accent)]/50 via-[var(--splash)]/35 to-[var(--accent-deep)]/40 opacity-70 shadow-[4px_0_24px_-8px_var(--accent-glow)] transition-all duration-200 hover:opacity-100 hover:shadow-[6px_0_32px_-6px_var(--accent-glow)] md:block"
          aria-label="Open sidebar"
          onClick={toggleLeft}
        />
      )}
    </div>
    </OpenCalendarProvider>
  );
}
