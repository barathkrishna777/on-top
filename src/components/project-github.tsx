"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDistanceToNow } from "date-fns";
import { ExternalLink, Trash2 } from "lucide-react";

const DEFAULT_REF = "__default__";

type RepoRow = {
  id: string;
  owner: string;
  repo: string;
  fullName: string;
  branch: string | null;
  defaultBranch: string;
  branches: string[];
  commits: {
    sha: string;
    message: string;
    author: string;
    date: string;
    url: string;
  }[];
  error?: string;
};

export function ProjectGithub({ projectId }: { projectId: string }) {
  const [repos, setRepos] = useState<RepoRow[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [branchBusyId, setBranchBusyId] = useState<string | null>(null);

  async function load() {
    const res = await fetch(`/api/projects/${projectId}/repos`);
    if (res.ok) {
      const data = await res.json();
      setRepos(data.repos ?? []);
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [projectId]);

  async function addRepo(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim()) return;
    setAdding(true);
    const res = await fetch(`/api/projects/${projectId}/repos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName: input.trim() }),
    });
    setAdding(false);
    if (res.ok) {
      setInput("");
      load();
    }
  }

  async function removeRepo(id: string) {
    await fetch(`/api/projects/${projectId}/repos/${id}`, {
      method: "DELETE",
    });
    load();
  }

  async function updateBranch(repoId: string, value: string) {
    const branch = value === DEFAULT_REF ? null : value;
    setBranchBusyId(repoId);
    await fetch(`/api/projects/${projectId}/repos/${repoId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ branch }),
    });
    setBranchBusyId(null);
    await load();
  }

  if (loading) {
    return (
      <p className="text-sm text-[var(--muted-foreground)]">Loading repos…</p>
    );
  }

  return (
    <section className="rounded-lg border border-[var(--border)] bg-[var(--muted)]/20 p-5">
      <h2 className="font-display text-lg font-medium">GitHub</h2>
      <p className="mt-1 text-sm text-[var(--muted-foreground)]">
        Link repositories and pick a branch to show the latest three commits for
        that ref.
      </p>
      <form onSubmit={addRepo} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-2">
          <Label htmlFor="repo-input">owner/repo or URL</Label>
          <Input
            id="repo-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="vercel/next.js"
          />
        </div>
        <Button type="submit" disabled={adding}>
          {adding ? "Adding…" : "Link repo"}
        </Button>
      </form>

      <ul className="mt-6 space-y-6">
        {repos.map((r) => (
          <li
            key={r.id}
            className="rounded-md border border-[var(--border)] bg-[var(--card)] p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <a
                href={`https://github.com/${r.fullName}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[var(--accent)] hover:underline"
              >
                {r.fullName}
              </a>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-[var(--muted-foreground)]"
                onClick={() => removeRepo(r.id)}
                aria-label={`Remove ${r.fullName}`}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>

            <div className="mt-3 max-w-xs space-y-2">
              <Label htmlFor={`branch-${r.id}`} className="text-xs">
                Branch
              </Label>
              <Select
                value={r.branch ?? DEFAULT_REF}
                onValueChange={(v) => updateBranch(r.id, v)}
                disabled={branchBusyId === r.id}
              >
                <SelectTrigger id={`branch-${r.id}`} className="h-9">
                  <SelectValue placeholder="Branch" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={DEFAULT_REF}>
                    Default ({r.defaultBranch})
                  </SelectItem>
                  {r.branches.map((name) => (
                    <SelectItem key={name} value={name}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {r.error ? (
              <p className="mt-2 text-xs text-amber-400">{r.error}</p>
            ) : null}
            <ol className="mt-3 space-y-2">
              {r.commits.map((c) => (
                <li key={c.sha} className="text-sm">
                  <a
                    href={c.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-start gap-2 text-[var(--foreground)] hover:text-[var(--accent)]"
                  >
                    <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-60" />
                    <span>
                      <span className="font-mono text-xs text-[var(--muted-foreground)]">
                        {c.sha}
                      </span>{" "}
                      {c.message}
                      <span className="mt-0.5 block text-xs text-[var(--muted-foreground)]">
                        {c.author} ·{" "}
                        {formatDistanceToNow(new Date(c.date), {
                          addSuffix: true,
                        })}
                      </span>
                    </span>
                  </a>
                </li>
              ))}
            </ol>
            {r.commits.length === 0 && !r.error ? (
              <p className="mt-2 text-xs text-[var(--muted-foreground)]">
                No commits loaded yet.
              </p>
            ) : null}
          </li>
        ))}
      </ul>
      {repos.length === 0 ? (
        <p className="mt-4 text-sm text-[var(--muted-foreground)]">
          No repositories linked.
        </p>
      ) : null}
    </section>
  );
}
