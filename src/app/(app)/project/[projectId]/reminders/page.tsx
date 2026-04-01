"use client";

import { useEffect, useState, use } from "react";
import { format } from "date-fns";
import { CalendarDays } from "lucide-react";
import { useOpenCalendar } from "@/components/open-calendar-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type Reminder = {
  id: string;
  title: string;
  fireAt: string;
};

export default function RemindersPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = use(params);
  const openCalendar = useOpenCalendar();
  const [items, setItems] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [fireAt, setFireAt] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    const res = await fetch(`/api/projects/${projectId}/reminders`);
    if (res.ok) setItems(await res.json());
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [projectId]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !fireAt) return;
    setSaving(true);
    const res = await fetch(`/api/projects/${projectId}/reminders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: title.trim(),
        fireAt: new Date(fireAt).toISOString(),
      }),
    });
    setSaving(false);
    if (res.ok) {
      setTitle("");
      setFireAt("");
      setOpen(false);
      load();
    }
  }

  async function remove(id: string) {
    if (!confirm("Delete reminder?")) return;
    await fetch(`/api/projects/${projectId}/reminders/${id}`, {
      method: "DELETE",
    });
    load();
  }

  if (loading) {
    return (
      <p className="text-[var(--muted-foreground)]">Loading reminders…</p>
    );
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h2 className="font-display text-2xl font-medium">Reminders</h2>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button type="button">New reminder</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>New reminder</DialogTitle>
            </DialogHeader>
            <form onSubmit={create} className="flex flex-col gap-4">
              <div className="space-y-2">
                <Label htmlFor="r-title">Title</Label>
                <Input
                  id="r-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="r-when">When</Label>
                <Input
                  id="r-when"
                  type="datetime-local"
                  value={fireAt}
                  onChange={(e) => setFireAt(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving…" : "Create"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
      <ul className="space-y-2">
        {items.map((r) => (
          <li
            key={r.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--card)] px-4 py-3"
          >
            <div>
              <p className="font-medium">{r.title}</p>
              <p className="text-sm text-[var(--muted-foreground)]">
                {format(new Date(r.fireAt), "MMM d, yyyy HH:mm")}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {openCalendar ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() =>
                    openCalendar({ focusDate: new Date(r.fireAt) })
                  }
                >
                  <CalendarDays className="h-4 w-4" />
                  In calendar
                </Button>
              ) : null}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-red-400"
                onClick={() => remove(r.id)}
              >
                Delete
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {items.length === 0 ? (
        <p className="text-[var(--muted-foreground)]">No reminders yet.</p>
      ) : null}
    </div>
  );
}
