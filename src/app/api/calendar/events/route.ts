import { addHours } from "date-fns";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/auth-user";
import { REMINDER_SOURCE_ID } from "@/lib/calendar-constants";

export async function GET(req: Request) {
  const r = await requireUserId();
  if ("error" in r) return r.error;

  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  if (!from || !to) {
    return NextResponse.json(
      { error: "from and to ISO dates required" },
      { status: 400 }
    );
  }

  const start = new Date(from);
  const end = new Date(to);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return NextResponse.json({ error: "Invalid date range" }, { status: 400 });
  }

  const [events, reminders] = await Promise.all([
    prisma.externalEvent.findMany({
      where: {
        userId: r.userId,
        AND: [{ startAt: { lte: end } }, { endAt: { gte: start } }],
      },
      orderBy: { startAt: "asc" },
      include: {
        source: { select: { id: true, label: true } },
      },
    }),
    prisma.reminder.findMany({
      where: {
        project: { userId: r.userId },
        fireAt: { gte: start, lte: end },
      },
      orderBy: { fireAt: "asc" },
      include: {
        project: { select: { id: true, title: true } },
      },
    }),
  ]);

  const externalPayload = events.map((ev) => ({
    id: ev.id,
    summary: ev.summary,
    startAt: ev.startAt.toISOString(),
    endAt: ev.endAt.toISOString(),
    allDay: ev.allDay,
    source: ev.source,
    eventKind: "external" as const,
    href: undefined as string | undefined,
    projectId: undefined as string | undefined,
    projectTitle: undefined as string | undefined,
  }));

  const reminderPayload = reminders.map((rem) => ({
    id: `reminder-${rem.id}`,
    summary: rem.title,
    startAt: rem.fireAt.toISOString(),
    endAt: addHours(rem.fireAt, 1).toISOString(),
    allDay: false,
    source: { id: REMINDER_SOURCE_ID, label: "Reminders" },
    eventKind: "reminder" as const,
    href: `/project/${rem.projectId}/reminders`,
    projectId: rem.projectId,
    projectTitle: rem.project.title,
  }));

  const merged = [...externalPayload, ...reminderPayload].sort(
    (a, b) =>
      new Date(a.startAt).getTime() - new Date(b.startAt).getTime()
  );

  return NextResponse.json(merged);
}
