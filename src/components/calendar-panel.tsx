"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { REMINDER_SOURCE_ID } from "@/lib/calendar-constants";
import { ChevronLeft, ChevronRight, Link2, Upload, X } from "lucide-react";

type CalEvent = {
  id: string;
  summary: string;
  startAt: string;
  endAt: string;
  allDay: boolean;
  source: { id: string; label: string };
  eventKind?: "external" | "reminder";
  href?: string;
  projectTitle?: string;
};

function formatEventWhen(ev: CalEvent) {
  const start = new Date(ev.startAt);
  if (ev.allDay) {
    return format(start, "MMM d, yyyy");
  }
  return format(start, "MMM d, yyyy HH:mm");
}

export function CalendarPanel({
  open,
  onOpenChange,
  focusTriggerRef,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  /** When opening via `useOpenCalendar({ focusDate })`, parent sets this ref; month view jumps then ref is cleared. */
  focusTriggerRef?: React.MutableRefObject<Date | undefined>;
}) {
  const [cursor, setCursor] = useState(() => new Date());
  const [events, setEvents] = useState<CalEvent[]>([]);
  const [sources, setSources] = useState<
    { id: string; label: string; _count: { events: number } }[]
  >([]);
  const [filterSource, setFilterSource] = useState<string | "all">("all");
  const [label, setLabel] = useState("");
  const [icsUrl, setIcsUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [msg, setMsg] = useState("");
  const [fileInputKey, setFileInputKey] = useState(0);
  const prevOpen = useRef(false);

  const monthStart = startOfMonth(cursor);
  const monthEnd = endOfMonth(cursor);
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd });

  const fetchCalendarData = useCallback(async (forCursor: Date) => {
    const ms = startOfMonth(forCursor);
    const me = endOfMonth(forCursor);
    const gs = startOfWeek(ms, { weekStartsOn: 1 });
    const ge = endOfWeek(me, { weekStartsOn: 1 });
    const from = gs.toISOString();
    const to = ge.toISOString();
    const [evRes, srcRes] = await Promise.all([
      fetch(
        `/api/calendar/events?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
      ),
      fetch("/api/calendar/sources"),
    ]);
    if (evRes.ok) setEvents(await evRes.json());
    if (srcRes.ok) setSources(await srcRes.json());
  }, []);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void (async () => {
      await fetchCalendarData(cursor);
      if (cancelled) return;
    })();
    return () => {
      cancelled = true;
    };
  }, [open, cursor, fetchCalendarData]);

  useEffect(() => {
    if (open && !prevOpen.current && focusTriggerRef?.current) {
      setCursor(startOfMonth(focusTriggerRef.current));
      focusTriggerRef.current = undefined;
    }
    prevOpen.current = open;
  }, [open, focusTriggerRef]);

  const reminderCount = useMemo(
    () => events.filter((e) => e.eventKind === "reminder").length,
    [events]
  );

  const filtered = useMemo(() => {
    if (filterSource === "all") return events;
    if (filterSource === REMINDER_SOURCE_ID) {
      return events.filter((e) => e.eventKind === "reminder");
    }
    return events.filter((e) => e.source.id === filterSource);
  }, [events, filterSource]);

  const byDay = useMemo(() => {
    const m = new Map<string, CalEvent[]>();
    for (const e of filtered) {
      const d = format(new Date(e.startAt), "yyyy-MM-dd");
      const arr = m.get(d) ?? [];
      arr.push(e);
      m.set(d, arr);
    }
    return m;
  }, [filtered]);

  async function runImport() {
    if (!file) {
      setMsg("Choose an .ics file first. Nothing is uploaded until you click the button below.");
      return;
    }
    setImporting(true);
    setMsg("");
    const fd = new FormData();
    fd.append("file", file);
    if (label.trim()) fd.append("label", label.trim());
    const res = await fetch("/api/calendar/import", {
      method: "POST",
      body: fd,
    });
    const data = await res.json().catch(() => ({}));
    setImporting(false);
    if (!res.ok) {
      const hint =
        typeof data.detail === "string" && data.detail.trim()
          ? ` ${data.detail}`
          : "";
      setMsg(`${data.error ?? "Import failed"}${hint}`.trim());
      return;
    }
    setMsg(`Imported ${data.eventsImported ?? 0} events into your calendar.`);
    setFile(null);
    setLabel("");
    setFileInputKey((k) => k + 1);
    await fetchCalendarData(cursor);
  }

  async function runImportUrl() {
    const url = icsUrl.trim();
    if (!url) {
      setMsg("Paste an https:// calendar URL (e.g. Google secret iCal link).");
      return;
    }
    setImporting(true);
    setMsg("");
    const res = await fetch("/api/calendar/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        icsUrl: url,
        label: label.trim() || undefined,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setImporting(false);
    if (!res.ok) {
      setMsg(String(data.error ?? "Import failed"));
      return;
    }
    setMsg(`Imported ${data.eventsImported ?? 0} events from the URL.`);
    setIcsUrl("");
    await fetchCalendarData(cursor);
  }

  return (
    <>
      {open && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/50 transition-opacity"
          aria-label="Close calendar"
          onClick={() => onOpenChange(false)}
        />
      )}
      <aside
        className={cn(
          "fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-[var(--border)] bg-[var(--card)] shadow-xl transition-transform duration-300 ease-out",
          open ? "translate-x-0" : "translate-x-full pointer-events-none"
        )}
        aria-hidden={!open}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--border)] px-4 py-3">
          <h2 className="font-display text-lg font-semibold">Calendar</h2>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => onOpenChange(false)}
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {/* Import first: explicit action only — picking a file does nothing until Import */}
          <div className="shrink-0 space-y-3 border-b border-[var(--border)] bg-[var(--muted)]/25 p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--muted-foreground)]">
              Import calendar
            </p>
            <details className="rounded-md border border-[var(--border)]/60 bg-[var(--background)]/40 px-3 py-2 text-xs text-[var(--muted-foreground)]">
              <summary className="cursor-pointer select-none font-medium text-[var(--foreground)]">
                Google Calendar — email vs link
              </summary>
              <p className="mt-2 leading-relaxed">
                Your <strong>Gmail address alone</strong> cannot be used to read
                your calendar — Google does not allow that without signing in
                (OAuth). What works: export an <strong>.ics</strong> file, or in
                Google Calendar open <strong>Settings → your calendar →
                Integrate calendar</strong> and copy the{" "}
                <strong>Secret address in iCal format</strong> (https URL).
                Paste that URL below — not your email.
              </p>
            </details>
            <div className="space-y-2">
              <Label htmlFor="ics-url">Calendar URL (https, optional label above)</Label>
              <Input
                id="ics-url"
                type="url"
                inputMode="url"
                autoComplete="off"
                placeholder="https://calendar.google.com/calendar/ical/…"
                value={icsUrl}
                onChange={(e) => {
                  setIcsUrl(e.target.value);
                  setMsg("");
                }}
              />
            </div>
            <Button
              type="button"
              variant="outline"
              className="w-full gap-2"
              disabled={importing || !icsUrl.trim()}
              onClick={() => void runImportUrl()}
            >
              <Link2 className="h-4 w-4" />
              {importing ? "Importing…" : "Import from URL"}
            </Button>
            <p className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]">
              Or upload a file
            </p>
            <p className="text-xs text-[var(--muted-foreground)]">
              Browsing for a file does not import anything until you click{" "}
              <span className="text-[var(--foreground)]">Import to calendar</span>.
            </p>
            <div className="space-y-2">
              <Label htmlFor="ics-label">Calendar label (optional)</Label>
              <Input
                id="ics-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Work"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ics-file">.ics file</Label>
              <Input
                key={fileInputKey}
                id="ics-file"
                type="file"
                accept=".ics,.ical,text/calendar,calendar/*"
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null);
                  setMsg("");
                }}
              />
              {file ? (
                <p className="text-xs text-[var(--muted-foreground)]">
                  Selected: <span className="text-[var(--foreground)]">{file.name}</span>
                </p>
              ) : null}
            </div>
            {msg ? (
              <p className="text-xs text-[var(--muted-foreground)]">{msg}</p>
            ) : null}
            <Button
              type="button"
              className="w-full gap-2"
              disabled={importing || !file}
              onClick={runImport}
            >
              <Upload className="h-4 w-4" />
              {importing ? "Importing…" : "Import to calendar"}
            </Button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="border-b border-[var(--border)] p-4">
              <div className="mb-3 flex items-center justify-between">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setCursor((d) => addMonths(d, -1))}
                  aria-label="Previous month"
                >
                  <ChevronLeft className="h-5 w-5" />
                </Button>
                <span className="font-display text-base font-medium">
                  {format(cursor, "MMMM yyyy")}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setCursor((d) => addMonths(d, 1))}
                  aria-label="Next month"
                >
                  <ChevronRight className="h-5 w-5" />
                </Button>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]">
                {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>
              <div className="mt-1 grid grid-cols-7 gap-1 text-sm">
                {days.map((day) => {
                  const key = format(day, "yyyy-MM-dd");
                  const dayEvents = byDay.get(key) ?? [];
                  const inMonth = isSameMonth(day, cursor);
                  return (
                    <div
                      key={key}
                      className={cn(
                        "min-h-[4rem] rounded-md border border-transparent p-1",
                        inMonth ? "bg-[var(--muted)]/30" : "opacity-40",
                        isToday(day) && "ring-1 ring-[var(--accent)]"
                      )}
                    >
                      <div className="text-right text-xs text-[var(--muted-foreground)]">
                        {format(day, "d")}
                      </div>
                      <div className="mt-0.5 space-y-0.5">
                        {dayEvents.slice(0, 2).map((ev) => (
                          <div
                            key={ev.id}
                            className={cn(
                              "truncate rounded px-0.5 text-[10px] text-[var(--foreground)]",
                              ev.eventKind === "reminder"
                                ? "bg-amber-500/25"
                                : "bg-[var(--accent)]/20"
                            )}
                            title={ev.summary}
                          >
                            {ev.summary}
                          </div>
                        ))}
                        {dayEvents.length > 2 ? (
                          <div className="text-[10px] text-[var(--muted-foreground)]">
                            +{dayEvents.length - 2}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2 border-b border-[var(--border)] px-4 py-2">
              <Label className="sr-only" htmlFor="cal-source-filter">
                Source
              </Label>
              <select
                id="cal-source-filter"
                className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--input-bg)] px-2 text-sm"
                value={filterSource}
                onChange={(e) => setFilterSource(e.target.value)}
              >
                <option value="all">Everything (ICS + reminders)</option>
                <option value={REMINDER_SOURCE_ID}>
                  Reminders only ({reminderCount})
                </option>
                {sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label} ({s._count.events})
                  </option>
                ))}
              </select>
            </div>

            <div className="p-4">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--muted-foreground)]">
                Agenda
              </p>
              <ul className="space-y-2">
                {filtered
                  .slice()
                  .sort(
                    (a, b) =>
                      new Date(a.startAt).getTime() -
                      new Date(b.startAt).getTime()
                  )
                  .map((ev) => (
                    <li
                      key={ev.id}
                      className={cn(
                        "rounded-md border px-3 py-2 text-sm",
                        ev.eventKind === "reminder"
                          ? "border-amber-500/35 bg-amber-500/5"
                          : "border-[var(--border)]"
                      )}
                    >
                      {ev.href ? (
                        <Link
                          href={ev.href}
                          className="font-medium text-[var(--foreground)] underline-offset-2 hover:underline"
                          onClick={() => onOpenChange(false)}
                        >
                          {ev.summary}
                        </Link>
                      ) : (
                        <p className="font-medium">{ev.summary}</p>
                      )}
                      <p className="text-xs text-[var(--muted-foreground)]">
                        {formatEventWhen(ev)} · {ev.source.label}
                        {ev.projectTitle ? ` · ${ev.projectTitle}` : ""}
                      </p>
                    </li>
                  ))}
              </ul>
              {filtered.length === 0 && (
                <p className="text-sm text-[var(--muted-foreground)]">
                  Nothing in this month for this filter. Project reminders appear
                  automatically; import ICS or a Google iCal URL above for more.
                </p>
              )}
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
