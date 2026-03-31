"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { format, isPast } from "date-fns";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FolderKanban, GitBranch, ListTodo, StickyNote, Bell, AlertCircle } from "lucide-react";

type DashboardCard = {
  id: string;
  title: string;
  description: string;
  color: string;
  openTaskCount: number;
  overdueCount: number;
  noteCount: number;
  reminderCount: number;
  repoCount: number;
  nextDue: { title: string; dueAt: string } | null;
};

export default function DashboardPage() {
  const [cards, setCards] = useState<DashboardCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [creating, setCreating] = useState(false);

  async function load() {
    const res = await fetch("/api/dashboard");
    if (res.ok) {
      const data = await res.json();
      setCards(data);
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function createProject(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: title.trim() }),
    });
    setCreating(false);
    if (res.ok) {
      setTitle("");
      setOpen(false);
      load();
    }
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-4xl font-semibold tracking-tight md:text-5xl">
            Your workspace
          </h1>
          <p className="mt-2 max-w-xl text-[var(--muted-foreground)]">
            Projects at a glance — open work, deadlines, and linked context.
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button type="button">New project</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>New project</DialogTitle>
            </DialogHeader>
            <form onSubmit={createProject} className="flex flex-col gap-4">
              <div className="space-y-2">
                <Label htmlFor="ptitle">Title</Label>
                <Input
                  id="ptitle"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Product launch"
                  required
                />
              </div>
              <Button type="submit" disabled={creating}>
                {creating ? "Creating…" : "Create"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <p className="text-[var(--muted-foreground)]">Loading projects…</p>
      ) : cards.length === 0 ? (
        <Card className="border-dashed border-[var(--border)] bg-transparent">
          <CardHeader>
            <CardTitle>No projects yet</CardTitle>
            <CardDescription>
              Create a project to start tracking tasks, notes, and reminders.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {cards.map((c) => (
            <li key={c.id}>
              <Link href={`/project/${c.id}`} className="block h-full">
                <Card className="h-full border-[var(--border)] transition-colors hover:border-[var(--accent)]/50">
                  <CardHeader className="pb-2">
                    <div className="flex items-start gap-3">
                      <span
                        className="mt-1 h-3 w-3 shrink-0 rounded-full"
                        style={{ backgroundColor: c.color }}
                        aria-hidden
                      />
                      <div className="min-w-0 flex-1">
                        <CardTitle className="line-clamp-2 text-lg">
                          {c.title}
                        </CardTitle>
                        {c.description ? (
                          <CardDescription className="mt-1 line-clamp-2">
                            {c.description}
                          </CardDescription>
                        ) : null}
                      </div>
                      <FolderKanban className="h-5 w-5 shrink-0 text-[var(--muted-foreground)]" />
                    </div>
                  </CardHeader>
                  <CardContent className="grid gap-3 border-t border-[var(--border)]/80 pt-4 text-sm">
                    <div className="grid grid-cols-2 gap-2 text-[var(--muted-foreground)]">
                      <div className="flex items-center gap-2">
                        <ListTodo className="h-4 w-4 text-[var(--accent)]" />
                        <span>{c.openTaskCount} open tasks</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <AlertCircle
                          className={`h-4 w-4 ${c.overdueCount ? "text-amber-400" : ""}`}
                        />
                        <span>
                          {c.overdueCount} overdue
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <StickyNote className="h-4 w-4" />
                        <span>{c.noteCount} notes</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Bell className="h-4 w-4" />
                        <span>{c.reminderCount} reminders</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-[var(--border)]/60 pt-3">
                      <div className="flex items-center gap-2 text-[var(--muted-foreground)]">
                        <GitBranch className="h-4 w-4" />
                        <span>{c.repoCount} repos</span>
                      </div>
                      {c.nextDue?.dueAt ? (
                        <span
                          className={`truncate text-xs ${isPast(new Date(c.nextDue.dueAt)) ? "text-amber-400" : ""}`}
                          title={c.nextDue.title}
                        >
                          Next: {c.nextDue.title.slice(0, 24)}
                          {c.nextDue.title.length > 24 ? "…" : ""} ·{" "}
                          {format(new Date(c.nextDue.dueAt), "MMM d")}
                        </span>
                      ) : (
                        <span className="text-xs text-[var(--muted-foreground)]">
                          No upcoming due dates
                        </span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
