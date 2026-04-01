import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/auth-user";
import { scheduleReindexTask } from "@/lib/workspace-rag-schedule";
import {
  TaskPriority,
  TaskStatus,
} from "@/generated/prisma/enums";
import { sanitizeCommitUrl } from "@/lib/task-constants";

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

  const tasks = await prisma.task.findMany({
    where: { projectId },
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { comments: true } },
    },
  });

  return NextResponse.json(tasks);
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

  const priority = (Object.values(TaskPriority) as string[]).includes(
    body.priority
  )
    ? body.priority
    : TaskPriority.MEDIUM;

  const status = (Object.values(TaskStatus) as string[]).includes(body.status)
    ? body.status
    : TaskStatus.TODO;

  let dueAt: Date | null = null;
  if (body.dueAt) {
    const d = new Date(body.dueAt);
    if (!Number.isNaN(d.getTime())) dueAt = d;
  }

  const commitUrl = sanitizeCommitUrl(body.commitUrl);

  const task = await prisma.task.create({
    data: {
      projectId,
      title,
      body: String(body.body ?? ""),
      priority,
      status,
      dueAt,
      commitUrl,
    },
  });

  scheduleReindexTask(r.userId, projectId, task.id);

  return NextResponse.json(task);
}
