"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type ProjectOption = { id: string; title: string };

export default function SettingsPage() {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [hasGithub, setHasGithub] = useState(false);
  const [githubToken, setGithubToken] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(true);
  const [projectList, setProjectList] = useState<ProjectOption[]>([]);
  const [deleteProjectId, setDeleteProjectId] = useState("");
  const [deletingProject, setDeletingProject] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/user/settings").then((r) => r.json()),
      fetch("/api/projects").then((r) => (r.ok ? r.json() : [])),
    ])
      .then(([d, plist]) => {
        if (cancelled) return;
        setEmail(d.email ?? "");
        setName(d.name ?? "");
        setHasGithub(!!d.hasGithubToken);
        if (Array.isArray(plist)) {
          setProjectList(
            plist.map((p: { id: string; title: string }) => ({
              id: p.id,
              title: p.title,
            }))
          );
        }
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/user/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (res.ok) setMsg("Profile saved");
    else setMsg("Could not save profile");
  }

  async function saveGithub(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/user/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ githubAccessToken: githubToken || null }),
    });
    if (res.ok) {
      setGithubToken("");
      setHasGithub(true);
      setMsg("GitHub token saved (used server-side only for private repos)");
    } else setMsg("Could not save token");
  }

  async function deleteProject() {
    if (!deleteProjectId) return;
    const p = projectList.find((x) => x.id === deleteProjectId);
    const title = p?.title ?? "this project";
    if (
      !confirm(
        `Delete “${title}” permanently? All tasks, notes, reminders, and linked GitHub repositories for this project will be removed. This cannot be undone.`
      )
    ) {
      return;
    }
    if (
      !confirm(
        `Second confirmation: delete “${title}” and everything in it?`
      )
    ) {
      return;
    }
    setDeletingProject(true);
    setMsg("");
    const res = await fetch(`/api/projects/${deleteProjectId}`, {
      method: "DELETE",
    });
    setDeletingProject(false);
    if (res.ok) {
      setProjectList((prev) => prev.filter((x) => x.id !== deleteProjectId));
      setDeleteProjectId("");
      setMsg(`Project “${title}” was deleted.`);
    } else {
      setMsg("Could not delete that project.");
    }
  }

  if (loading) {
    return <p className="text-[var(--muted-foreground)]">Loading…</p>;
  }

  return (
    <div className="mx-auto max-w-lg space-y-8">
      <div>
        <h1 className="font-display text-3xl font-semibold">Profile & settings</h1>
        <p className="mt-1 text-sm text-[var(--muted-foreground)]">
          Account details and GitHub access. The workspace assistant reads{" "}
          <code className="text-xs">ANTHROPIC_API_KEY</code> from{" "}
          <code className="text-xs">.env</code> only (not stored in your profile).
        </p>
      </div>

      <Card className="border-[var(--border)]">
        <CardHeader>
          <CardTitle>Profile</CardTitle>
          <CardDescription>Email is fixed; update your display name.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={saveProfile} className="space-y-4">
            <div className="space-y-2">
              <Label>Email</Label>
              <Input value={email} disabled readOnly className="opacity-70" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <Button type="submit">Save profile</Button>
          </form>
        </CardContent>
      </Card>

      <Card className="border-[var(--border)]">
        <CardHeader>
          <CardTitle>GitHub</CardTitle>
          <CardDescription>
            Optional personal access token for private repositories. Stored in
            your database — use a fine-scoped token in production.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={saveGithub} className="space-y-4">
            <p className="text-xs text-[var(--muted-foreground)]">
              Status: {hasGithub ? "Token on file" : "No token (public repos only)"}
            </p>
            <div className="space-y-2">
              <Label htmlFor="gh">Personal access token</Label>
              <Input
                id="gh"
                type="password"
                autoComplete="off"
                value={githubToken}
                onChange={(e) => setGithubToken(e.target.value)}
                placeholder="ghp_…"
              />
            </div>
            <Button type="submit">Save token</Button>
            <p className="text-xs text-[var(--muted-foreground)]">
              Leave blank and save to clear the stored token.
            </p>
          </form>
        </CardContent>
      </Card>

      <details className="rounded-lg border border-[var(--border)]/70 bg-[var(--muted)]/10 text-sm text-[var(--muted-foreground)]">
        <summary className="cursor-pointer select-none px-4 py-3 font-medium text-[var(--muted-foreground)] transition-colors hover:text-[var(--foreground)]">
          Advanced — delete a project
        </summary>
        <div className="space-y-4 border-t border-[var(--border)]/60 px-4 py-4">
          <p className="text-xs leading-relaxed">
            Remove a project and all of its tasks, notes, reminders, linked
            repositories, and related data. Hidden here on purpose; use only
            when you mean it.
          </p>
          {projectList.length === 0 ? (
            <p className="text-xs">You have no projects to delete.</p>
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="min-w-0 flex-1 space-y-2">
                <Label htmlFor="delete-project" className="text-xs">
                  Project
                </Label>
                <select
                  id="delete-project"
                  className="h-10 w-full rounded-md border border-[var(--border)] bg-[var(--input-bg)] px-3 text-sm text-[var(--foreground)]"
                  value={deleteProjectId}
                  onChange={(e) => setDeleteProjectId(e.target.value)}
                >
                  <option value="">Choose a project…</option>
                  {projectList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
              <Button
                type="button"
                variant="destructive"
                disabled={!deleteProjectId || deletingProject}
                onClick={() => void deleteProject()}
              >
                {deletingProject ? "Deleting…" : "Delete project"}
              </Button>
            </div>
          )}
        </div>
      </details>

      {msg ? (
        <p className="text-sm text-[var(--muted-foreground)]">{msg}</p>
      ) : null}
    </div>
  );
}
