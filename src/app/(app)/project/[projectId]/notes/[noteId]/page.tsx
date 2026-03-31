"use client";

import { useCallback, useEffect, useState, use } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/utils";

export default function NoteDetailPage({
  params,
}: {
  params: Promise<{ projectId: string; noteId: string }>;
}) {
  const { projectId, noteId } = use(params);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [preview, setPreview] = useState(false);

  async function load() {
    const res = await fetch(`/api/projects/${projectId}/notes/${noteId}`);
    if (res.ok) {
      const n = await res.json();
      setTitle(n.title);
      setContent(n.content ?? "");
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [projectId, noteId]);

  const save = useCallback(async () => {
    setSaveError(null);
    setSaving(true);
    setJustSaved(false);
    try {
      const res = await fetch(`/api/projects/${projectId}/notes/${noteId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, content }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setSaveError(
          typeof err.error === "string" ? err.error : "Could not save note"
        );
        return;
      }
      setJustSaved(true);
      window.setTimeout(() => setJustSaved(false), 2000);
    } finally {
      setSaving(false);
    }
  }, [projectId, noteId, title, content]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "s") {
        e.preventDefault();
        void save();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [save]);

  async function remove() {
    if (!confirm("Delete this note?")) return;
    await fetch(`/api/projects/${projectId}/notes/${noteId}`, {
      method: "DELETE",
    });
    window.location.href = `/project/${projectId}/notes`;
  }

  if (loading) {
    return <p className="text-[var(--muted-foreground)]">Loading…</p>;
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href={`/project/${projectId}/notes`}
        className="text-sm text-[var(--accent)] hover:underline"
      >
        ← Back to notes
      </Link>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant={preview ? "outline" : "default"}
          size="sm"
          onClick={() => setPreview(false)}
        >
          Edit
        </Button>
        <Button
          type="button"
          variant={preview ? "default" : "outline"}
          size="sm"
          onClick={() => setPreview(true)}
        >
          Preview
        </Button>
        <span className="flex-1" />
        <Button
          type="button"
          size="sm"
          onClick={() => void save()}
          disabled={saving}
          className={cn(
            "min-w-[5.5rem] touch-manipulation transition-transform active:scale-[0.97]",
            saving && "cursor-wait"
          )}
        >
          {saving ? "Saving…" : justSaved ? "Saved" : "Save"}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={remove}>
          Delete
        </Button>
      </div>
      <p className="mt-2 text-xs text-[var(--muted-foreground)]">
        Content is stored as Markdown.{" "}
        <kbd className="rounded border border-[var(--border)] bg-[var(--muted)]/40 px-1 font-mono text-[10px]">
          ⌘S
        </kbd>{" "}
        /{" "}
        <kbd className="rounded border border-[var(--border)] bg-[var(--muted)]/40 px-1 font-mono text-[10px]">
          Ctrl+S
        </kbd>{" "}
        to save.
      </p>
      {saveError ? (
        <p className="mt-2 text-xs text-amber-400">{saveError}</p>
      ) : null}
      <div className="mt-6 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="note-title">Title</Label>
          <Input
            id="note-title"
            value={title}
            onChange={(e) => {
              setJustSaved(false);
              setTitle(e.target.value);
            }}
          />
        </div>
        {preview ? (
          <div className="max-w-none rounded-lg border border-[var(--border)] bg-[var(--muted)]/20 p-6 text-[var(--foreground)] [&_a]:text-[var(--accent)] [&_h1]:font-display [&_h2]:font-display [&_ul]:list-disc [&_ul]:pl-6">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {content || "*No content*"}
            </ReactMarkdown>
          </div>
        ) : (
          <div className="space-y-2">
            <Label htmlFor="note-body">Body (Markdown)</Label>
            <textarea
              id="note-body"
              placeholder={
                "# Heading\n\nWrite **markdown** here — lists, links, and code fences are supported."
              }
              className="min-h-[320px] w-full rounded-md border border-[var(--border)] bg-[var(--input-bg)] px-3 py-2 font-mono text-sm leading-relaxed placeholder:text-[var(--muted-foreground)]/70"
              value={content}
              onChange={(e) => {
                setJustSaved(false);
                setContent(e.target.value);
              }}
              spellCheck={false}
            />
          </div>
        )}
      </div>
    </div>
  );
}
