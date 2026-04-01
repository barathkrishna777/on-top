import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/auth-user";
import {
  schedulePurgeTaskIndex,
  scheduleReindexTask,
} from "@/lib/workspace-rag-schedule";
import {
  TaskPriority,
  TaskStatus,
} from "@/generated/prisma/enums";
import { sanitizeCommitUrl } from "@/lib/task-constants";

type Ctx = {
  params: Promise<{ projectId: string; taskId: string }>;
};

async function assertTask(userId: string, projectId: string, taskId: string) {
  const task = await prisma.task.findFirst({
    where: {
      id: taskId,
      projectId,
      project: { userId },
    },
  });
  return task;
}

export async function PATCH(req: Request, { params }: Ctx) {
  const r = await requireUserId();
  if ("error" in r) return r.error;
  const { projectId, taskId } = await params;

  const existing = await assertTask(r.userId, projectId, taskId);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json().catch(() => ({}));
  const data: {
    title?: string;
    body?: string;
    status?: TaskStatus;
    priority?: TaskPriority;
    dueAt?: Date | null;
    commitUrl?: string | null;
  } = {};

  if (body.title != null) data.title = String(body.title).trim();
  if (body.body != null) data.body = String(body.body);
  if (
    body.status != null &&
    (Object.values(TaskStatus) as string[]).includes(body.status)
  ) {
    data.status = body.status as TaskStatus;
  }
  if (
    body.priority != null &&
    (Object.values(TaskPriority) as string[]).includes(body.priority)
  ) {
    data.priority = body.priority as TaskPriority;
  }
  if (body.dueAt === null) data.dueAt = null;
  else if (body.dueAt) {
    const d = new Date(body.dueAt);
    if (!Number.isNaN(d.getTime())) data.dueAt = d;
  }
  if (body.commitUrl !== undefined) {
    data.commitUrl = sanitizeCommitUrl(body.commitUrl);
  }

  const task = await prisma.task.update({
    where: { id: taskId },
    data,
  });

  scheduleReindexTask(r.userId, projectId, taskId);

  return NextResponse.json(task);
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const r = await requireUserId();
  if ("error" in r) return r.error;
  const { projectId, taskId } = await params;

  const existing = await assertTask(r.userId, projectId, taskId);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const comments = await prisma.taskComment.findMany({
    where: { taskId },
    select: { id: true },
  });

  await prisma.task.delete({ where: { id: taskId } });
  schedulePurgeTaskIndex(
    taskId,
    comments.map((c) => c.id)
  );
  return NextResponse.json({ ok: true });
}
