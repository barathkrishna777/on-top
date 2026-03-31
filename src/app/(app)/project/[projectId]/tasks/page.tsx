"use client";

import { useCallback, useEffect, useMemo, useState, use } from "react";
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
  isHttpUrl,
  priorityUrgencyCaretCount,
  type TaskPriorityValue,
  type TaskStatusValue,
} from "@/lib/task-constants";
import { cn } from "@/lib/utils";
import {
  dueAtToIsoFromDatetimeLocal,
  formatDueLabel,
  isoToDatetimeLocalValue,
} from "@/lib/datetime-local";
import {
  ChevronUp,
  GitCommitHorizontal,
  MessageSquare,
  ExternalLink,
  Pencil,
} from "lucide-react";

type TaskRow = {
  id: string;
  title: string;
  body: string;
  status: string;
  priority: string;
  dueAt: string | null;
  commitUrl: string | null;
  createdAt: string;
  updatedAt: string;
  _count: { comments: number };
};

type CommentRow = {
  id: string;
  body: string;
  createdAt: string;
  user: { name: string | null; email: string | null };
};

type SortKey =
  | "priority-desc"
  | "priority-asc"
  | "due-asc"
  | "due-desc"
  | "status-asc"
  | "status-desc"
  | "updated-desc"
  | "updated-asc"
  | "title-asc"
  | "title-desc";

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "priority-desc", label: "Priority (urgent first)" },
  { value: "priority-asc", label: "Priority (low first)" },
  { value: "due-asc", label: "Due date (soonest)" },
  { value: "due-desc", label: "Due date (latest)" },
  { value: "status-asc", label: "Status (to-do → done)" },
  { value: "status-desc", label: "Status (done → to-do)" },
  { value: "updated-desc", label: "Recently updated" },
  { value: "updated-asc", label: "Least recently updated" },
  { value: "title-asc", label: "Title A–Z" },
  { value: "title-desc", label: "Title Z–A" },
];

function priorityRank(p: string): number {
  const i = TASK_PRIORITIES.indexOf(p as TaskPriorityValue);
  return i === -1 ? 99 : i;
}

function statusRank(s: string): number {
  const i = TASK_STATUSES.indexOf(s as TaskStatusValue);
  return i === -1 ? 99 : i;
}

function dueTime(t: string | null): number | null {
  if (!t) return null;
  const x = new Date(t).getTime();
  return Number.isNaN(x) ? null : x;
}

function tieBreak(a: TaskRow, b: TaskRow): number {
  return (
    new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

function sortTasks(list: TaskRow[], sortKey: SortKey): TaskRow[] {
  const out = [...list];
  out.sort((a, b) => {
    let c = 0;
    switch (sortKey) {
      case "priority-desc":
        c = priorityRank(a.priority) - priorityRank(b.priority);
        break;
      case "priority-asc":
        c = priorityRank(b.priority) - priorityRank(a.priority);
        break;
      case "due-asc": {
        const da = dueTime(a.dueAt);
        const db = dueTime(b.dueAt);
        if (da == null && db == null) c = 0;
        else if (da == null) c = 1;
        else if (db == null) c = -1;
        else c = da - db;
        break;
      }
      case "due-desc": {
        const da = dueTime(a.dueAt);
        const db = dueTime(b.dueAt);
        if (da == null && db == null) c = 0;
        else if (da == null) c = 1;
        else if (db == null) c = -1;
        else c = db - da;
        break;
      }
      case "status-asc":
        c = statusRank(a.status) - statusRank(b.status);
        break;
      case "status-desc":
        c = statusRank(b.status) - statusRank(a.status);
        break;
      case "updated-desc":
        c =
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
        break;
      case "updated-asc":
        c =
          new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
        break;
      case "title-asc":
        c = a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
        break;
      case "title-desc":
        c = b.title.localeCompare(a.title, undefined, { sensitivity: "base" });
        break;
      default:
        c = 0;
    }
    if (c !== 0) return c;
    return tieBreak(a, b);
  });
  return out;
}

function priorityCaretClass(p: string) {
  switch (p) {
    case "URGENT":
      return "text-rose-400/90";
    case "HIGH":
      return "text-amber-400/85";
    case "MEDIUM":
      return "text-[var(--muted-foreground)]/75";
    default:
      return "";
  }
}

function taskStatusSurface(status: string) {
  switch (status) {
    case "TODO":
      return "border-l-[3px] border-l-amber-500/50 bg-gradient-to-r from-amber-500/[0.07] to-transparent";
    case "IN_PROGRESS":
      return "border-l-[3px] border-l-[var(--accent)]/55 bg-gradient-to-r from-[var(--accent-dim)] to-transparent";
    case "DONE":
      return "border-l-[3px] border-l-emerald-500/45 bg-gradient-to-r from-emerald-500/[0.06] to-transparent";
    default:
      return "";
  }
}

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
  const [commitUrlNew, setCommitUrlNew] = useState("");
  const [saving, setSaving] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [comments, setComments] = useState<Record<string, CommentRow[]>>({});
  const [commentText, setCommentText] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("priority-desc");

  const [editingTask, setEditingTask] = useState<TaskRow | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editBody, setEditBody] = useState("");
  const [editPriority, setEditPriority] = useState("MEDIUM");
  const [editDueAt, setEditDueAt] = useState("");
  const [editCommitUrl, setEditCommitUrl] = useState("");
  const [editStatus, setEditStatus] = useState<string>("TODO");
  const [editSaving, setEditSaving] = useState(false);

  function openEdit(t: TaskRow) {
    setEditingTask(t);
    setEditTitle(t.title);
    setEditBody(t.body ?? "");
    setEditPriority(t.priority);
    setEditDueAt(isoToDatetimeLocalValue(t.dueAt));
    setEditCommitUrl(t.commitUrl ?? "");
    setEditStatus(t.status);
  }

  function closeEdit() {
    setEditingTask(null);
  }

  async function load() {
    const res = await fetch(`/api/projects/${projectId}/tasks`);
    if (res.ok) {
      const data = (await res.json()) as TaskRow[];
      setTasks(data);
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [projectId]);

  const sorted = useMemo(
    () => sortTasks(tasks, sortKey),
    [tasks, sortKey]
  );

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
        dueAt: dueAt.trim()
          ? dueAtToIsoFromDatetimeLocal(dueAt)
          : null,
        commitUrl: commitUrlNew.trim() || null,
      }),
    });
    setSaving(false);
    if (res.ok) {
      setTitle("");
      setBody("");
      setDueAt("");
      setCommitUrlNew("");
      setPriority("MEDIUM");
      setOpen(false);
      load();
    }
  }

  const patchTask = useCallback(
    async (taskId: string, patch: Record<string, unknown>) => {
      await fetch(`/api/projects/${projectId}/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      load();
    },
    [projectId]
  );

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingTask || !editTitle.trim()) return;
    setEditSaving(true);
    await fetch(`/api/projects/${projectId}/tasks/${editingTask.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editTitle.trim(),
        body: editBody,
        priority: editPriority,
        status: editStatus,
        dueAt: editDueAt.trim()
          ? dueAtToIsoFromDatetimeLocal(editDueAt)
          : null,
        commitUrl: editCommitUrl.trim() || null,
      }),
    });
    setEditSaving(false);
    closeEdit();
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

  if (loading) {
    return <p className="text-[var(--muted-foreground)]">Loading tasks…</p>;
  }

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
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
                        {TASK_PRIORITIES.map((p) => (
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
                <div className="space-y-2">
                  <Label htmlFor="t-commit">Commit / PR link (optional)</Label>
                  <Input
                    id="t-commit"
                    type="url"
                    placeholder="https://github.com/org/repo/commit/abc123…"
                    value={commitUrlNew}
                    onChange={(e) => setCommitUrlNew(e.target.value)}
                  />
                  <p className="text-xs text-[var(--muted-foreground)]">
                    Paste a GitHub commit or pull-request URL for traceability.
                  </p>
                </div>
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving…" : "Create task"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
        <div className="flex max-w-md flex-col gap-2">
          <Label htmlFor="task-sort" className="text-xs">
            Sort by
          </Label>
          <Select
            value={sortKey}
            onValueChange={(v) => setSortKey(v as SortKey)}
          >
            <SelectTrigger id="task-sort" className="w-full max-w-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Dialog
        open={!!editingTask}
        onOpenChange={(o) => {
          if (!o) closeEdit();
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit task</DialogTitle>
          </DialogHeader>
          {editingTask ? (
            <form onSubmit={saveEdit} className="flex flex-col gap-4">
              <div className="space-y-2">
                <Label htmlFor="e-title">Title</Label>
                <Input
                  id="e-title"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="e-body">Details</Label>
                <textarea
                  id="e-body"
                  className="min-h-[100px] w-full rounded-md border border-[var(--border)] bg-[var(--input-bg)] px-3 py-2 text-sm"
                  value={editBody}
                  onChange={(e) => setEditBody(e.target.value)}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select value={editStatus} onValueChange={setEditStatus}>
                    <SelectTrigger>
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
                </div>
                <div className="space-y-2">
                  <Label>Priority</Label>
                  <Select value={editPriority} onValueChange={setEditPriority}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TASK_PRIORITIES.map((p) => (
                        <SelectItem key={p} value={p}>
                          {p.replace("_", " ")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="e-due">Due</Label>
                <Input
                  id="e-due"
                  type="datetime-local"
                  value={editDueAt}
                  onChange={(e) => setEditDueAt(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="e-commit">Commit / PR link</Label>
                <Input
                  id="e-commit"
                  type="url"
                  placeholder="https://github.com/…/commit/…"
                  value={editCommitUrl}
                  onChange={(e) => setEditCommitUrl(e.target.value)}
                />
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button type="submit" disabled={editSaving}>
                  {editSaving ? "Saving…" : "Save changes"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeEdit}
                  disabled={editSaving}
                >
                  Cancel
                </Button>
              </div>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>

      <ul className="space-y-3">
        {sorted.map((t) => {
          const dueLabel = formatDueLabel(t.dueAt);
          const dueOverdue =
            Boolean(t.dueAt) &&
            t.status !== "DONE" &&
            isPast(new Date(t.dueAt!));
          const urgencyCarets = priorityUrgencyCaretCount(t.priority);

          return (
          <li
            key={t.id}
            className={cn(
              "rounded-lg border border-[var(--border)] bg-[var(--card)] p-4 pl-[1.05rem]",
              taskStatusSurface(t.status)
            )}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-start gap-x-2.5 gap-y-1">
                  <p className="min-w-0 font-medium">{t.title}</p>
                  {urgencyCarets > 0 ? (
                    <span
                      className={cn(
                        "inline-flex shrink-0 flex-col items-center self-start",
                        priorityCaretClass(t.priority)
                      )}
                      title={`Priority: ${t.priority.replace("_", " ")}`}
                      aria-label={`${t.priority.replace("_", " ")} priority`}
                    >
                      {Array.from({ length: urgencyCarets }, (_, i) => (
                        <ChevronUp
                          key={i}
                          className={cn(
                            "size-[14px] shrink-0 stroke-[2.75]",
                            i > 0 && "-mt-2"
                          )}
                          aria-hidden
                        />
                      ))}
                    </span>
                  ) : null}
                </div>
                {t.body ? (
                  <p className="mt-1 whitespace-pre-wrap text-sm text-[var(--muted-foreground)]">
                    {t.body}
                  </p>
                ) : null}
                <p className="mt-2 text-xs text-[var(--muted-foreground)]">
                  <span className="text-[var(--foreground)]/90">
                    {t.priority.replace("_", " ")}
                  </span>
                  <span className="mx-1.5 text-[var(--border)]">·</span>
                  {dueLabel ? (
                    <span
                      className={
                        dueOverdue ? "font-medium text-amber-400" : ""
                      }
                    >
                      Due {dueLabel}
                    </span>
                  ) : (
                    <span>No due date</span>
                  )}
                </p>
                {isHttpUrl(t.commitUrl) ? (
                  <p className="mt-2">
                    <a
                      href={t.commitUrl!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline"
                    >
                      <GitCommitHorizontal className="h-3.5 w-3.5 shrink-0" />
                      Open commit / PR
                      <ExternalLink className="h-3 w-3 opacity-70" />
                    </a>
                  </p>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <Select
                  value={t.status}
                  onValueChange={(v) => patchTask(t.id, { status: v })}
                >
                  <SelectTrigger className="h-8 w-[128px] text-xs">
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
                  className="h-8 gap-1.5"
                  onClick={() => openEdit(t)}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8"
                  onClick={() => toggleComments(t.id)}
                >
                  <MessageSquare className="mr-1 h-3.5 w-3.5" />
                  {t._count.comments}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 text-red-400"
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
          );
        })}
      </ul>
      {sorted.length === 0 ? (
        <p className="text-[var(--muted-foreground)]">No tasks yet.</p>
      ) : null}
    </div>
  );
}
