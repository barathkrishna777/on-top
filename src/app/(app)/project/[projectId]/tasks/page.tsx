"use client";

import { useEffect, useState, use } from "react";
import { format, isPast } from "date-fns";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskPriorityValue,
} from "@/lib/task-constants";
import { MessageSquare } from "lucide-react";

type TaskRow = {
  id: string;
  title: string;
  body: string;
  status: string;
  priority: string;
  dueAt: string | null;
  _count: { comments: number };
};

type CommentRow = {
  id: string;
  body: string;
  createdAt: string;
  user: { name: string | null; email: string | null };
};

export default function TasksPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = use(params);
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [priority, setPriority] = useState<string>("MEDIUM");
  const [dueAt, setDueAt] = useState("");
  const [saving, setSaving] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [comments, setComments] = useState<Record<string, CommentRow[]>>({});
  const [commentText, setCommentText] = useState("");

  async function load() {
    const res = await fetch(`/api/projects/${projectId}/tasks`);
    if (res.ok) setTasks(await res.json());
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [projectId]);

  async function createTask(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    const res = await fetch(`/api/projects/${projectId}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: title.trim(),
        body,
        priority,
        dueAt: dueAt || null,
      }),
    });
    setSaving(false);
    if (res.ok) {
      setTitle("");
      setBody("");
      setDueAt("");
      setPriority("MEDIUM");
      setOpen(false);
      load();
    }
  }

  async function patchTask(
    taskId: string,
    patch: Record<string, unknown>
  ) {
    await fetch(`/api/projects/${projectId}/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    load();
  }

  async function toggleComments(taskId: string) {
    if (expanded === taskId) {
      setExpanded(null);
      return;
    }
    setExpanded(taskId);
    const res = await fetch(
      `/api/projects/${projectId}/tasks/${taskId}/comments`
    );
    if (res.ok) {
      const data = await res.json();
      setComments((c) => ({ ...c, [taskId]: data }));
    }
  }

  async function addComment(taskId: string) {
    if (!commentText.trim()) return;
    await fetch(`/api/projects/${projectId}/tasks/${taskId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: commentText.trim() }),
    });
    setCommentText("");
    const res2 = await fetch(
      `/api/projects/${projectId}/tasks/${taskId}/comments`
    );
    if (res2.ok) {
      const data = await res2.json();
      setComments((c) => ({ ...c, [taskId]: data }));
    }
    load();
  }

  async function removeTask(taskId: string) {
    if (!confirm("Delete this task?")) return;
    await fetch(`/api/projects/${projectId}/tasks/${taskId}`, {
      method: "DELETE",
    });
    load();
  }

  const priorityOrder = TASK_PRIORITIES;

  const sorted = [...tasks].sort((a, b) => {
    const pa = priorityOrder.indexOf(a.priority as TaskPriorityValue);
    const pb = priorityOrder.indexOf(b.priority as TaskPriorityValue);
    const sa = pa === -1 ? 99 : pa;
    const sb = pb === -1 ? 99 : pb;
    if (sa !== sb) return sa - sb;
    const da = a.dueAt ? new Date(a.dueAt).getTime() : Infinity;
    const db = b.dueAt ? new Date(b.dueAt).getTime() : Infinity;
    return da - db;
  });

  if (loading) {
    return <p className="text-[var(--muted-foreground)]">Loading tasks…</p>;
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-4">
        <h2 className="font-display text-2xl font-medium">Tasks</h2>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button type="button">New task</Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>New task</DialogTitle>
            </DialogHeader>
            <form onSubmit={createTask} className="flex flex-col gap-4">
              <div className="space-y-2">
                <Label htmlFor="t-title">Title</Label>
                <Input
                  id="t-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="t-body">Details</Label>
                <textarea
                  id="t-body"
                  className="min-h-[80px] w-full rounded-md border border-[var(--border)] bg-[var(--input-bg)] px-3 py-2 text-sm"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Priority</Label>
                  <Select value={priority} onValueChange={setPriority}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {priorityOrder.map((p) => (
                        <SelectItem key={p} value={p}>
                          {p.replace("_", " ")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="t-due">Due</Label>
                  <Input
                    id="t-due"
                    type="datetime-local"
                    value={dueAt}
                    onChange={(e) => setDueAt(e.target.value)}
                  />
                </div>
              </div>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving…" : "Create task"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <ul className="space-y-3">
        {sorted.map((t) => (
          <li
            key={t.id}
            className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{t.title}</p>
                {t.body ? (
                  <p className="mt-1 text-sm text-[var(--muted-foreground)] whitespace-pre-wrap">
                    {t.body}
                  </p>
                ) : null}
                <div className="mt-2 flex flex-wrap gap-2 text-xs text-[var(--muted-foreground)]">
                  <span className="rounded bg-[var(--muted)] px-2 py-0.5">
                    {t.priority}
                  </span>
                  {t.dueAt ? (
                    <span
                      className={
                        t.status !== "DONE" &&
                        isPast(new Date(t.dueAt))
                          ? "text-amber-400"
                          : ""
                      }
                    >
                      Due {format(new Date(t.dueAt), "MMM d, yyyy HH:mm")}
                    </span>
                  ) : null}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={t.status}
                  onValueChange={(v) => patchTask(t.id, { status: v })}
                >
                  <SelectTrigger className="w-[140px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TASK_STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s.replace("_", " ")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => toggleComments(t.id)}
                >
                  <MessageSquare className="mr-1 h-4 w-4" />
                  {t._count.comments}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-red-400"
                  onClick={() => removeTask(t.id)}
                >
                  Delete
                </Button>
              </div>
            </div>
            {expanded === t.id ? (
              <div className="mt-4 border-t border-[var(--border)] pt-4">
                <ul className="space-y-2">
                  {(comments[t.id] ?? []).map((c) => (
                    <li
                      key={c.id}
                      className="rounded-md bg-[var(--muted)]/40 px-3 py-2 text-sm"
                    >
                      <p>{c.body}</p>
                      <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                        {c.user.name || c.user.email} ·{" "}
                        {format(new Date(c.createdAt), "MMM d, HH:mm")}
                      </p>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex gap-2">
                  <Input
                    placeholder="Add a comment"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addComment(t.id);
                      }
                    }}
                  />
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => addComment(t.id)}
                  >
                    Send
                  </Button>
                </div>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      {sorted.length === 0 ? (
        <p className="text-[var(--muted-foreground)]">No tasks yet.</p>
      ) : null}
    </div>
  );
}
