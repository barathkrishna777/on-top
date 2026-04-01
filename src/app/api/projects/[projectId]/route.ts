import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/auth-user";
import { scheduleReindexProject } from "@/lib/workspace-rag-schedule";

type Ctx = { params: Promise<{ projectId: string }> };

async function assertProject(userId: string, projectId: string) {
  return prisma.project.findFirst({
    where: { id: projectId, userId },
  });
}

export async function GET(_req: Request, { params }: Ctx) {
  const r = await requireUserId();
  if ("error" in r) return r.error;
  const { projectId } = await params;

  const project = await assertProject(r.userId, projectId);
  if (!project) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(project);
}

export async function PATCH(req: Request, { params }: Ctx) {
  const r = await requireUserId();
  if ("error" in r) return r.error;
  const { projectId } = await params;

  const existing = await assertProject(r.userId, projectId);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json().catch(() => ({}));
  const data: {
    title?: string;
    description?: string;
    color?: string;
  } = {};
  if (body.title != null) data.title = String(body.title).trim();
  if (body.description != null) data.description = String(body.description);
  if (body.color != null) data.color = String(body.color);

  const project = await prisma.project.update({
    where: { id: projectId },
    data,
  });

  scheduleReindexProject(r.userId, projectId);

  return NextResponse.json(project);
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const r = await requireUserId();
  if ("error" in r) return r.error;
  const { projectId } = await params;

  const existing = await assertProject(r.userId, projectId);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.project.delete({ where: { id: projectId } });
  return NextResponse.json({ ok: true });
}
