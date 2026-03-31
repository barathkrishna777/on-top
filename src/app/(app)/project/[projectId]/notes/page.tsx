"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { format } from "date-fns";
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
import { notePlainExcerpt } from "@/lib/note-preview";

type Note = {
  id: string;
  title: string;
  content: string;
  updatedAt: string;
};

export default function NotesListPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = use(params);
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    const res = await fetch(`/api/projects/${projectId}/notes`);
    if (res.ok) setNotes(await res.json());
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [projectId]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    const res = await fetch(`/api/projects/${projectId}/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: title.trim() }),
    });
    setSaving(false);
    if (res.ok) {
      const note = await res.json();
      setTitle("");
      setOpen(false);
      load();
      window.location.href = `/project/${projectId}/notes/${note.id}`;
    }
  }

  if (loading) {
    return <p className="text-[var(--muted-foreground)]">Loading notes…</p>;
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h2 className="font-display text-2xl font-medium">Notes</h2>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button type="button">New note</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>New note</DialogTitle>
            </DialogHeader>
            <form onSubmit={create} className="flex flex-col gap-4">
              <div className="space-y-2">
                <Label htmlFor="n-title">Title</Label>
                <Input
                  id="n-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" disabled={saving}>
                {saving ? "Creating…" : "Create & edit"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
      <ul className="divide-y divide-[var(--border)] rounded-lg border border-[var(--border)]">
        {notes.map((n) => {
          const excerpt = notePlainExcerpt(n.content ?? "");
          return (
            <li key={n.id}>
              <Link
                href={`/project/${projectId}/notes/${n.id}`}
                className="block px-4 py-3 transition-colors hover:bg-[var(--muted)]/30"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="font-medium text-[var(--foreground)]">
                    {n.title}
                  </span>
                  <span className="shrink-0 text-xs text-[var(--muted-foreground)]">
                    {format(new Date(n.updatedAt), "MMM d, yyyy")}
                  </span>
                </div>
                {excerpt ? (
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--muted-foreground)]">
                    {excerpt}
                  </p>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
      {notes.length === 0 ? (
        <p className="mt-4 text-[var(--muted-foreground)]">No notes yet.</p>
      ) : null}
    </div>
  );
}
