import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/auth-user";
import { scheduleReindexReminder } from "@/lib/workspace-rag-schedule";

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

  const reminders = await prisma.reminder.findMany({
    where: { projectId },
    orderBy: { fireAt: "asc" },
  });

  return NextResponse.json(reminders);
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

  const fireAt = body.fireAt ? new Date(body.fireAt) : null;
  if (!fireAt || Number.isNaN(fireAt.getTime())) {
    return NextResponse.json({ error: "Valid fireAt required" }, { status: 400 });
  }

  const reminder = await prisma.reminder.create({
    data: { projectId, title, fireAt },
  });

  scheduleReindexReminder(r.userId, projectId, reminder.id);

  return NextResponse.json(reminder);
}
