import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/auth-user";
import { scheduleReindexProject } from "@/lib/workspace-rag-schedule";

export async function GET() {
  const r = await requireUserId();
  if ("error" in r) return r.error;

  const projects = await prisma.project.findMany({
    where: { userId: r.userId },
    orderBy: { updatedAt: "desc" },
    select: { id: true, title: true, color: true, updatedAt: true },
  });

  return NextResponse.json(projects);
}

export async function POST(req: Request) {
  const r = await requireUserId();
  if ("error" in r) return r.error;

  const body = await req.json().catch(() => ({}));
  const title = String(body.title ?? "").trim();
  if (!title) {
    return NextResponse.json({ error: "Title required" }, { status: 400 });
  }

  const project = await prisma.project.create({
    data: {
      title,
      description: String(body.description ?? ""),
      color: String(body.color ?? "#3d5a80"),
      userId: r.userId,
    },
  });

  scheduleReindexProject(r.userId, project.id);

  return NextResponse.json(project);
}
