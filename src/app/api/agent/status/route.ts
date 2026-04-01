import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/auth-user";

export async function GET() {
  const r = await requireUserId();
  if ("error" in r) return r.error;

  const hasEnv = !!process.env.ANTHROPIC_API_KEY?.trim();

  const chunkCount = await prisma.workspaceChunk.count({
    where: { userId: r.userId },
  });

  return NextResponse.json({
    ready: hasEnv,
    keySource: hasEnv ? "env" : "none",
    chunkCount,
  });
}
