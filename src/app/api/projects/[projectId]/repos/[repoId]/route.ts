import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/auth-user";

type Ctx = { params: Promise<{ projectId: string; repoId: string }> };

async function assertLinkedRepo(userId: string, projectId: string, repoId: string) {
  return prisma.linkedRepo.findFirst({
    where: {
      id: repoId,
      projectId,
      project: { userId },
    },
  });
}

export async function PATCH(req: Request, { params }: Ctx) {
  const r = await requireUserId();
  if ("error" in r) return r.error;
  const { projectId, repoId } = await params;

  const row = await assertLinkedRepo(r.userId, projectId, repoId);
  if (!row) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json().catch(() => ({}));
  const raw = body.branch;
  const branch =
    raw === null || raw === undefined || raw === ""
      ? null
      : String(raw).trim() || null;

  const updated = await prisma.linkedRepo.update({
    where: { id: repoId },
    data: { branch },
  });

  return NextResponse.json({ id: updated.id, branch: updated.branch });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const r = await requireUserId();
  if ("error" in r) return r.error;
  const { projectId, repoId } = await params;

  const row = await assertLinkedRepo(r.userId, projectId, repoId);

  if (!row) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.linkedRepo.delete({ where: { id: repoId } });
  return NextResponse.json({ ok: true });
}
