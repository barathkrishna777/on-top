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

export default function SettingsPage() {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [hasGithub, setHasGithub] = useState(false);
  const [githubToken, setGithubToken] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/user/settings")
      .then((r) => r.json())
      .then((d) => {
        setEmail(d.email ?? "");
        setName(d.name ?? "");
        setHasGithub(!!d.hasGithubToken);
        setLoading(false);
      })
      .catch(() => setLoading(false));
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

  if (loading) {
    return <p className="text-[var(--muted-foreground)]">Loading…</p>;
  }

  return (
    <div className="mx-auto max-w-lg space-y-8">
      <div>
        <h1 className="font-display text-3xl font-semibold">Profile & settings</h1>
        <p className="mt-1 text-sm text-[var(--muted-foreground)]">
          Account details and GitHub access for linked repositories.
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

      {msg ? (
        <p className="text-sm text-[var(--muted-foreground)]">{msg}</p>
      ) : null}
    </div>
  );
}
