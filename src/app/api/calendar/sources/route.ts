import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/auth-user";

export async function GET() {
  const r = await requireUserId();
  if ("error" in r) return r.error;

  const sources = await prisma.calendarSource.findMany({
    where: { userId: r.userId },
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { events: true } } },
  });

  return NextResponse.json(sources);
}
