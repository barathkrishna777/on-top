import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/auth-user";
import { SOURCE_REMINDER } from "@/lib/workspace-rag";
import {
  scheduleDeleteChunks,
  scheduleReindexReminder,
} from "@/lib/workspace-rag-schedule";

type Ctx = { params: Promise<{ projectId: string; reminderId: string }> };

async function assertReminder(
  userId: string,
  projectId: string,
  reminderId: string
) {
  return prisma.reminder.findFirst({
    where: {
      id: reminderId,
      projectId,
      project: { userId },
    },
  });
}

export async function PATCH(req: Request, { params }: Ctx) {
  const r = await requireUserId();
  if ("error" in r) return r.error;
  const { projectId, reminderId } = await params;

  const existing = await assertReminder(r.userId, projectId, reminderId);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json().catch(() => ({}));
  const data: { title?: string; fireAt?: Date } = {};
  if (body.title != null) data.title = String(body.title).trim();
  if (body.fireAt) {
    const d = new Date(body.fireAt);
    if (!Number.isNaN(d.getTime())) data.fireAt = d;
  }

  const reminder = await prisma.reminder.update({
    where: { id: reminderId },
    data,
  });

  scheduleReindexReminder(r.userId, projectId, reminderId);

  return NextResponse.json(reminder);
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const r = await requireUserId();
  if ("error" in r) return r.error;
  const { projectId, reminderId } = await params;

  const existing = await assertReminder(r.userId, projectId, reminderId);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.reminder.delete({ where: { id: reminderId } });
  scheduleDeleteChunks(SOURCE_REMINDER, reminderId);
  return NextResponse.json({ ok: true });
}
