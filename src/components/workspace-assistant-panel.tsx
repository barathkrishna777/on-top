"use client";

import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  buildPageContext,
  parseProjectId,
} from "@/lib/assistant-path-context";
import { Loader2, Send } from "lucide-react";

export type AssistantScopeMode = "page" | "project" | "all";

type ChatMsg =
  | { role: "user"; content: string }
  | { role: "assistant"; content: string; sources?: Source[] };

type Source = {
  index: number;
  type: string;
  id: string;
  label: string;
  excerpt: string;
};

const textareaClass =
  "min-h-[88px] w-full resize-y rounded-md border border-[var(--border)] bg-[var(--input-bg)] px-3 py-2 text-sm text-[var(--foreground)] shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] placeholder:text-[var(--muted-foreground)] focus-visible:border-[var(--accent)]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]";

const mdWrap =
  "max-w-none text-sm leading-relaxed [&_a]:text-[var(--accent)] [&_a]:underline [&_code]:rounded [&_code]:bg-[var(--muted)]/35 [&_code]:px-1 [&_code]:font-mono [&_code]:text-[0.9em] [&_h1]:mb-2 [&_h1]:text-base [&_h1]:font-semibold [&_h2]:mb-2 [&_h2]:text-sm [&_h2]:font-semibold [&_li]:mb-1 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-2 [&_p:last-child]:mb-0 [&_strong]:font-semibold [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5";

export function WorkspaceAssistantPanel({
  variant,
  pathname,
}: {
  variant: "page" | "drawer";
  pathname: string;
}) {
  const fromPath = parseProjectId(pathname);
  const [projects, setProjects] = useState<{ id: string; title: string }[]>(
    []
  );
  const [scopeMode, setScopeMode] = useState<AssistantScopeMode>(() =>
    fromPath ? "page" : "all"
  );
  const [manualProjectId, setManualProjectId] = useState("");
  const [status, setStatus] = useState<{
    ready: boolean;
    keySource: string;
    chunkCount: number;
  } | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [reindexing, setReindexing] = useState(false);
  const [err, setErr] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (fromPath) setManualProjectId(fromPath);
  }, [fromPath]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/agent/status").then((r) => r.json()),
      fetch("/api/projects").then((r) => (r.ok ? r.json() : [])),
    ])
      .then(([s, plist]) => {
        if (cancelled) return;
        if (s && typeof s.ready === "boolean") setStatus(s);
        if (Array.isArray(plist)) {
          setProjects(
            plist.map((p: { id: string; title: string }) => ({
              id: p.id,
              title: p.title,
            }))
          );
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function reindex() {
    setReindexing(true);
    setErr("");
    try {
      const res = await fetch("/api/agent/reindex", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErr(typeof data.error === "string" ? data.error : "Reindex failed");
        return;
      }
      setTimeout(() => {
        void fetch("/api/agent/status")
          .then((r) => r.json())
          .then((s) => {
            if (s && typeof s.ready === "boolean") setStatus(s);
          });
      }, 2000);
    } finally {
      setReindexing(false);
    }
  }

  function resolvePayload() {
    let projectId: string | null = null;
    let pageContext: string | null = null;

    if (scopeMode === "all") {
      projectId = null;
      pageContext = null;
    } else if (scopeMode === "project") {
      projectId = fromPath ?? (manualProjectId.trim() || null);
      pageContext = null;
    } else {
      pageContext = buildPageContext(pathname);
      projectId = fromPath ?? null;
    }

    return { projectId, pageContext };
  }

  async function send() {
    const text = input.trim();
    if (!text || loading) return;

    const { projectId, pageContext } = resolvePayload();
    if (scopeMode === "project" && !projectId) {
      setErr("Choose a project below, or open one from the sidebar.");
      return;
    }

    setInput("");
    setErr("");
    const prev = messages;
    const next: ChatMsg[] = [...prev, { role: "user", content: text }];
    setMessages(next);
    setLoading(true);

    try {
      const apiMessages = next.map((m) => ({
        role: m.role,
        content: m.content,
      }));
      const res = await fetch("/api/agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: apiMessages,
          projectId,
          pageContext,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErr(typeof data.error === "string" ? data.error : "Request failed");
        setMessages(prev);
        return;
      }
      const reply = typeof data.reply === "string" ? data.reply : "";
      const sources: Source[] = Array.isArray(data.sources) ? data.sources : [];
      setMessages([
        ...next,
        {
          role: "assistant",
          content: reply,
          sources: sources.length ? sources : undefined,
        },
      ]);
    } catch {
      setErr("Network error");
      setMessages(prev);
    } finally {
      setLoading(false);
    }
  }

  const scopeButtons = (
    <div className="flex flex-wrap gap-2">
      {(
        [
          ["page", "This page"],
          ["project", "This project"],
          ["all", "All workspaces"],
        ] as const
      ).map(([mode, label]) => (
        <Button
          key={mode}
          type="button"
          size="sm"
          variant={scopeMode === mode ? "default" : "outline"}
          className="h-8 text-xs"
          onClick={() => setScopeMode(mode)}
        >
          {label}
        </Button>
      ))}
    </div>
  );

  const projectPicker =
    scopeMode === "project" && !fromPath ? (
      <div className="space-y-2">
        <Label htmlFor="asst-project" className="text-xs">
          Project
        </Label>
        <select
          id="asst-project"
          className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--input-bg)] px-2 text-sm text-[var(--foreground)]"
          value={manualProjectId}
          onChange={(e) => setManualProjectId(e.target.value)}
        >
          <option value="">Select a project…</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
      </div>
    ) : null;

  const statusLine =
    status == null
      ? "Loading…"
      : status.ready
        ? `${status.chunkCount} indexed chunks · ANTHROPIC_API_KEY set · Claude Haiku`
        : "Set ANTHROPIC_API_KEY in your local `.env` (gitignored — never commit it).";

  const chatBlock = (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="min-h-[160px] flex-1 space-y-3 overflow-y-auto rounded-md border border-[var(--border)]/60 bg-[var(--muted)]/5 p-3">
        {messages.length === 0 ? (
          <p className="text-xs text-[var(--muted-foreground)]">
            {variant === "drawer"
              ? "Ask about this screen, one project, or everything."
              : "Try: “Summarize my open tasks” or “What’s on my calendar this week?”"}
          </p>
        ) : null}
        {messages.map((m, i) => (
          <div
            key={i}
            className={cn(
              "rounded-lg px-3 py-2 text-sm",
              m.role === "user"
                ? "ml-6 bg-[var(--accent-dim)] text-[var(--foreground)]"
                : "mr-2 border border-[var(--border)]/50 bg-[var(--background)]"
            )}
          >
            {m.role === "assistant" ? (
              <div>
                <div className={mdWrap}>
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {m.content}
                  </ReactMarkdown>
                </div>
                {m.sources?.length ? (
                  <ul className="mt-2 space-y-1.5 border-t border-[var(--border)]/50 pt-2 text-[11px] text-[var(--muted-foreground)]">
                    {m.sources.map((s) => (
                      <li key={`${s.type}-${s.id}-${s.index}`}>
                        <span className="font-medium text-[var(--foreground)]">
                          [{s.index}]
                        </span>{" "}
                        {s.label}
                        {s.excerpt ? (
                          <span className="mt-0.5 block opacity-90">
                            {s.excerpt}
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : (
              <p className="whitespace-pre-wrap">{m.content}</p>
            )}
          </div>
        ))}
        {loading ? (
          <div className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Haiku is thinking…
          </div>
        ) : null}
        <div ref={bottomRef} />
      </div>

      <div className="flex flex-col gap-2">
        <textarea
          className={textareaClass}
          placeholder="Message…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
          disabled={loading}
        />
        {!status?.ready ? (
          <p className="text-[11px] text-[var(--muted-foreground)]">
            You can type a draft below; <strong>Send</strong> stays off until{" "}
            <code className="rounded bg-[var(--muted)]/30 px-1">ANTHROPIC_API_KEY</code>{" "}
            is set in <code className="rounded bg-[var(--muted)]/30 px-1">.env</code> and
            the dev server is restarted.
          </p>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setMessages([]);
              setErr("");
            }}
          >
            Clear
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={loading || !status?.ready || !input.trim()}
            onClick={() => void send()}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Send className="mr-2 h-4 w-4" />
                Send
              </>
            )}
          </Button>
        </div>
      </div>

      {err ? (
        <p className="text-xs text-amber-600 dark:text-amber-400">{err}</p>
      ) : null}
    </div>
  );

  if (variant === "drawer") {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3 px-1">
        <div className="shrink-0 space-y-2 border-b border-[var(--border)]/60 pb-3">
          <p className="text-[11px] leading-snug text-[var(--muted-foreground)]">
            {statusLine}
          </p>
          {scopeButtons}
          {projectPicker}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 text-xs"
              disabled={reindexing}
              onClick={() => void reindex()}
            >
              {reindexing ? (
                <Loader2 className="mr-1 h-3 w-3 animate-spin" />
              ) : null}
              Reindex
            </Button>
          </div>
        </div>
        {chatBlock}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Card className="border-[var(--border)]">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Scope &amp; index</CardTitle>
          <CardDescription>{statusLine}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label className="text-xs">What should answers focus on?</Label>
            {scopeButtons}
            <p className="text-xs text-[var(--muted-foreground)]">
              <strong>This page</strong> adds where you are in the app.{" "}
              <strong>This project</strong> limits search to one project (plus
              calendar). <strong>All workspaces</strong> searches everything.
            </p>
          </div>
          {projectPicker}
          <Button
            type="button"
            variant="outline"
            disabled={reindexing}
            onClick={() => void reindex()}
          >
            {reindexing ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Starting…
              </>
            ) : (
              "Reindex everything"
            )}
          </Button>
        </CardContent>
      </Card>

      <Card className="flex min-h-[420px] flex-col border-[var(--border)]">
        <CardHeader className="shrink-0 pb-2">
          <CardTitle className="text-base">Chat</CardTitle>
          <CardDescription>
            Powered by Claude Haiku over lexical search on your workspace.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex min-h-0 flex-1 flex-col">
          {chatBlock}
        </CardContent>
      </Card>
    </div>
  );
}
