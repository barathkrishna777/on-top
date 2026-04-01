import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/auth-user";
import { scheduleReindexTaskComment } from "@/lib/workspace-rag-schedule";

type Ctx = {
  params: Promise<{ projectId: string; taskId: string }>;
};

async function assertTask(userId: string, projectId: string, taskId: string) {
  return prisma.task.findFirst({
    where: {
      id: taskId,
      projectId,
      project: { userId },
    },
    select: { id: true },
  });
}

export async function GET(_req: Request, { params }: Ctx) {
  const r = await requireUserId();
  if ("error" in r) return r.error;
  const { projectId, taskId } = await params;

  const t = await assertTask(r.userId, projectId, taskId);
  if (!t) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const comments = await prisma.taskComment.findMany({
    where: { taskId },
    orderBy: { createdAt: "asc" },
    include: { user: { select: { name: true, email: true } } },
  });

  return NextResponse.json(comments);
}

export async function POST(req: Request, { params }: Ctx) {
  const r = await requireUserId();
  if ("error" in r) return r.error;
  const { projectId, taskId } = await params;

  const t = await assertTask(r.userId, projectId, taskId);
  if (!t) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const text = String(body.body ?? "").trim();
  if (!text) {
    return NextResponse.json({ error: "Comment text required" }, { status: 400 });
  }

  const comment = await prisma.taskComment.create({
    data: {
      taskId,
      userId: r.userId,
      body: text,
    },
    include: { user: { select: { name: true, email: true } } },
  });

  scheduleReindexTaskComment(r.userId, projectId, taskId, comment.id);

  return NextResponse.json(comment);
}
