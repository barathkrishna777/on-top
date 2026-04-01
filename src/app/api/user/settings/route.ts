import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/auth-user";

export async function GET() {
  const r = await requireUserId();
  if ("error" in r) return r.error;

  const user = await prisma.user.findUnique({
    where: { id: r.userId },
    select: {
      email: true,
      name: true,
      image: true,
      githubAccessToken: true,
    },
  });

  if (!user) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({
    email: user.email,
    name: user.name,
    image: user.image,
    hasGithubToken: !!user.githubAccessToken,
  });
}

export async function PATCH(req: Request) {
  const r = await requireUserId();
  if ("error" in r) return r.error;

  const body = await req.json().catch(() => ({}));

  const data: {
    name?: string | null;
    githubAccessToken?: string | null;
  } = {};

  if (body.name !== undefined) {
    const n = String(body.name ?? "").trim();
    data.name = n || null;
  }

  if (body.githubAccessToken !== undefined) {
    const t = String(body.githubAccessToken ?? "").trim();
    data.githubAccessToken = t || null;
  }

  const user = await prisma.user.update({
    where: { id: r.userId },
    data,
    select: {
      email: true,
      name: true,
      image: true,
      githubAccessToken: true,
    },
  });

  return NextResponse.json({
    email: user.email,
    name: user.name,
    image: user.image,
    hasGithubToken: !!user.githubAccessToken,
  });
}
