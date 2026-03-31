import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/auth-user";
import {
  fetchRepoBranchNames,
  fetchRepoCommits,
  fetchRepoDefaultBranch,
  parseOwnerRepo,
} from "@/lib/github";

type Ctx = { params: Promise<{ projectId: string }> };

async function assertProject(userId: string, projectId: string) {
  return prisma.project.findFirst({
    where: { id: projectId, userId },
    select: { id: true },
  });
}

export async function GET(_req: Request, { params }: Ctx) {
  const r = await requireUserId();
  if ("error" in r) return r.error;
  const { projectId } = await params;

  const p = await assertProject(r.userId, projectId);
  if (!p) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const user = await prisma.user.findUnique({
    where: { id: r.userId },
    select: { githubAccessToken: true },
  });

  const linked = await prisma.linkedRepo.findMany({
    where: { projectId },
    orderBy: { createdAt: "asc" },
  });

  const repos = await Promise.all(
    linked.map(async (lr) => {
      const token = user?.githubAccessToken;
      const [meta, branchList, commitsRes] = await Promise.all([
        fetchRepoDefaultBranch(lr.owner, lr.repo, token),
        fetchRepoBranchNames(lr.owner, lr.repo, token),
        fetchRepoCommits(lr.owner, lr.repo, token, lr.branch),
      ]);

      const defaultBranch =
        "defaultBranch" in meta ? meta.defaultBranch : "main";
      const rawNames = branchList.branches ?? [];
      const stored = lr.branch?.trim() || null;
      const branchSet = new Set(rawNames);
      if (stored && !branchSet.has(stored)) rawNames.unshift(stored);
      const branches = [...new Set(rawNames)].sort((a, b) => {
        if (a === defaultBranch) return -1;
        if (b === defaultBranch) return 1;
        return a.localeCompare(b);
      });

      const metaErr = "error" in meta ? meta.error : undefined;
      const branchesErr = branchList.error;
      const error =
        commitsRes.error ?? metaErr ?? branchesErr ?? undefined;

      return {
        id: lr.id,
        owner: lr.owner,
        repo: lr.repo,
        fullName: `${lr.owner}/${lr.repo}`,
        branch: stored,
        defaultBranch,
        branches,
        commits: commitsRes.commits,
        error,
      };
    })
  );

  return NextResponse.json({ repos });
}

export async function POST(req: Request, { params }: Ctx) {
  const r = await requireUserId();
  if ("error" in r) return r.error;
  const { projectId } = await params;

  const p = await assertProject(r.userId, projectId);
  if (!p) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const raw = String(body.fullName ?? body.url ?? "").trim();
  const parsed = parseOwnerRepo(raw);
  if (!parsed) {
    return NextResponse.json(
      { error: "Use owner/repo or a github.com URL" },
      { status: 400 }
    );
  }

  try {
    const linked = await prisma.linkedRepo.create({
      data: {
        projectId,
        owner: parsed.owner,
        repo: parsed.repo,
      },
    });
    return NextResponse.json(linked);
  } catch {
    return NextResponse.json(
      { error: "Repository already linked" },
      { status: 409 }
    );
  }
}
