import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/auth-user";
import { getAnthropicApiKey } from "@/lib/anthropic-key";
import { runWorkspaceChat } from "@/lib/workspace-rag";

type Msg = { role: "user" | "assistant" | "system"; content: string };

function parseMessages(raw: unknown): Msg[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const out: Msg[] = [];
  for (const m of raw) {
    if (!m || typeof m !== "object") return null;
    const role = (m as { role?: string }).role;
    const content = (m as { content?: string }).content;
    if (role !== "user" && role !== "assistant" && role !== "system") {
      return null;
    }
    if (typeof content !== "string") return null;
    out.push({ role, content });
  }
  return out;
}

export async function POST(req: Request) {
  const r = await requireUserId();
  if ("error" in r) return r.error;

  const key = getAnthropicApiKey();
  if (!key) {
    return NextResponse.json(
      {
        error:
          "No ANTHROPIC_API_KEY in the server environment. Add it to your local `.env` file (not committed to git).",
      },
      { status: 503 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const messages = parseMessages(body.messages);
  if (!messages) {
    return NextResponse.json(
      { error: "Body must include messages: [{ role, content }, ...]" },
      { status: 400 }
    );
  }

  let projectId: string | null =
    typeof body.projectId === "string" && body.projectId.trim()
      ? body.projectId.trim()
      : null;

  if (projectId) {
    const p = await prisma.project.findFirst({
      where: { id: projectId, userId: r.userId },
      select: { id: true },
    });
    if (!p) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
  }

  const pageContext =
    typeof body.pageContext === "string" && body.pageContext.trim()
      ? body.pageContext.trim()
      : null;

  try {
    const result = await runWorkspaceChat({
      userId: r.userId,
      projectId,
      pageContext,
      messages,
      apiKey: key,
    });
    return NextResponse.json(result);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Chat failed";
    console.error("[agent/chat]", e);
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
