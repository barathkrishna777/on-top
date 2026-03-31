import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/auth-user";
import { TaskStatus } from "@/generated/prisma/enums";

export async function GET() {
  const r = await requireUserId();
  if ("error" in r) return r.error;

  const projects = await prisma.project.findMany({
    where: { userId: r.userId },
    orderBy: { updatedAt: "desc" },
    include: {
      tasks: {
        where: { NOT: { status: TaskStatus.DONE } },
        select: { id: true, title: true, dueAt: true, status: true },
      },
      _count: {
        select: {
          notes: true,
          reminders: true,
          linkedRepos: true,
        },
      },
    },
  });

  const now = new Date();

  const cards = projects.map((p) => {
    const open = p.tasks;
    const openTaskCount = open.length;
    const overdueCount = open.filter(
      (t) => t.dueAt && new Date(t.dueAt) < now
    ).length;
    const withDue = open
      .filter((t) => t.dueAt)
      .sort(
        (a, b) =>
          new Date(a.dueAt!).getTime() - new Date(b.dueAt!).getTime()
      );
    const nextDue = withDue[0]
      ? { title: withDue[0].title, dueAt: withDue[0].dueAt }
      : null;

    return {
      id: p.id,
      title: p.title,
      description: p.description,
      color: p.color,
      updatedAt: p.updatedAt,
      openTaskCount,
      overdueCount,
      noteCount: p._count.notes,
      reminderCount: p._count.reminders,
      repoCount: p._count.linkedRepos,
      nextDue,
    };
  });

  return NextResponse.json(cards);
}
