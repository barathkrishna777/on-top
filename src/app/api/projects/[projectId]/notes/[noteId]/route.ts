import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/auth-user";
import { SOURCE_NOTE } from "@/lib/workspace-rag";
import {
  scheduleDeleteChunks,
  scheduleReindexNote,
} from "@/lib/workspace-rag-schedule";

type Ctx = { params: Promise<{ projectId: string; noteId: string }> };

async function assertNote(
  userId: string,
  projectId: string,
  noteId: string
) {
  return prisma.note.findFirst({
    where: {
      id: noteId,
      projectId,
      project: { userId },
    },
  });
}

export async function GET(_req: Request, { params }: Ctx) {
  const r = await requireUserId();
  if ("error" in r) return r.error;
  const { projectId, noteId } = await params;

  const note = await assertNote(r.userId, projectId, noteId);
  if (!note) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json(note);
}

export async function PATCH(req: Request, { params }: Ctx) {
  const r = await requireUserId();
  if ("error" in r) return r.error;
  const { projectId, noteId } = await params;

  const existing = await assertNote(r.userId, projectId, noteId);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json().catch(() => ({}));
  const data: { title?: string; content?: string } = {};
  if (body.title != null) data.title = String(body.title).trim();
  if (body.content != null) data.content = String(body.content);

  const note = await prisma.note.update({
    where: { id: noteId },
    data,
  });

  scheduleReindexNote(r.userId, projectId, noteId);

  return NextResponse.json(note);
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const r = await requireUserId();
  if ("error" in r) return r.error;
  const { projectId, noteId } = await params;

  const existing = await assertNote(r.userId, projectId, noteId);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.note.delete({ where: { id: noteId } });
  scheduleDeleteChunks(SOURCE_NOTE, noteId);
  return NextResponse.json({ ok: true });
}
