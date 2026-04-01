import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/auth-user";
import { scheduleReindexNote } from "@/lib/workspace-rag-schedule";

type Ctx = { params: Promise<{ projectId: string }> };

async function assertProject(userId: string, projectId: string) {
  return prisma.project.findFirst({
    where: { id: projectId, userId },
    select: { id: true },
  });
}

export async function GET(_req: Request, { params }: Ctx) {
  const r = await requireUserId();
  if ("error" in r) return r.error;
  const { projectId } = await params;

  const p = await assertProject(r.userId, projectId);
  if (!p) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const notes = await prisma.note.findMany({
    where: { projectId },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json(notes);
}

export async function POST(req: Request, { params }: Ctx) {
  const r = await requireUserId();
  if ("error" in r) return r.error;
  const { projectId } = await params;

  const p = await assertProject(r.userId, projectId);
  if (!p) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const title = String(body.title ?? "").trim();
  if (!title) {
    return NextResponse.json({ error: "Title required" }, { status: 400 });
  }

  const note = await prisma.note.create({
    data: {
      projectId,
      title,
      content: String(body.content ?? ""),
    },
  });

  scheduleReindexNote(r.userId, projectId, note.id);

  return NextResponse.json(note);
}
