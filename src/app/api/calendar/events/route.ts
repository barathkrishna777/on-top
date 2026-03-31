import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/auth-user";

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

  // Overlap: event intersects [start, end] ⇔ startAt <= end && endAt >= start
  const events = await prisma.externalEvent.findMany({
    where: {
      userId: r.userId,
      AND: [{ startAt: { lte: end } }, { endAt: { gte: start } }],
    },
    orderBy: { startAt: "asc" },
    include: {
      source: { select: { id: true, label: true } },
    },
  });

  return NextResponse.json(events);
}
