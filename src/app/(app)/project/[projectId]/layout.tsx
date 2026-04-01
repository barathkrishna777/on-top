import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Settings } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { ProjectGithub } from "@/components/project-github";
import { ProjectTabsNav } from "@/components/project-tabs-nav";
import { Button } from "@/components/ui/button";

export default async function ProjectLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ projectId: string }>;
}) {
  const session = await auth();
  const { projectId } = await params;

  if (!session?.user?.id) notFound();

  const project = await prisma.project.findFirst({
    where: { id: projectId, userId: session.user.id },
  });

  if (!project) notFound();

  const tabs = [
    { href: `/project/${projectId}/tasks`, label: "Tasks" },
    { href: `/project/${projectId}/notes`, label: "Notes" },
    { href: `/project/${projectId}/reminders`, label: "Reminders" },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-center gap-2 border-b border-[var(--border)]/60 pb-4">
        <Button variant="outline" size="sm" className="gap-1.5" asChild>
          <Link href="/">
            <ArrowLeft className="h-4 w-4" />
            Dashboard
          </Link>
        </Button>
        <span className="hidden h-4 w-px bg-[var(--border)] sm:block" aria-hidden />
        <Button variant="ghost" size="sm" className="gap-1.5 text-[var(--muted-foreground)]" asChild>
          <Link href="/settings">
            <Settings className="h-4 w-4" />
            Settings
          </Link>
        </Button>
      </div>

      <div className="mb-8 flex flex-col gap-4 border-b border-[var(--border)] pb-8">
        <div className="flex flex-wrap items-start gap-4">
          <span
            className="mt-2 h-4 w-4 shrink-0 rounded-full"
            style={{ backgroundColor: project.color }}
            aria-hidden
          />
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-3xl font-semibold md:text-4xl">
              {project.title}
            </h1>
            {project.description ? (
              <p className="mt-2 max-w-2xl text-[var(--muted-foreground)]">
                {project.description}
              </p>
            ) : null}
          </div>
        </div>
        <ProjectTabsNav tabs={tabs} />
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,20rem)] lg:items-start">
        <div className="min-w-0">{children}</div>
        <aside className="min-w-0 lg:pl-2">
          <ProjectGithub projectId={projectId} />
        </aside>
      </div>
    </div>
  );
}
