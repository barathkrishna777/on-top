/** Project id from `/project/[id]/…` or null. */
export function parseProjectId(pathname: string): string | null {
  const m = pathname.match(/^\/project\/([^/]+)/);
  return m?.[1] ?? null;
}

/** Human-readable description of the current route for the assistant. */
export function buildPageContext(pathname: string): string {
  const projectId = parseProjectId(pathname);
  if (pathname === "/" || pathname === "") {
    return "Home / dashboard (overview of all projects).";
  }
  if (pathname.startsWith("/settings")) {
    return "Profile & settings page.";
  }
  if (pathname.startsWith("/assistant")) {
    return "Full-page workspace assistant.";
  }
  if (projectId) {
    if (pathname.includes("/tasks")) {
      return `Tasks list for a project (project id: ${projectId}).`;
    }
    if (pathname.includes("/reminders")) {
      return `Reminders for a project (project id: ${projectId}).`;
    }
    const noteMatch = pathname.match(/^\/project\/[^/]+\/notes\/([^/]+)/);
    if (noteMatch) {
      return `A single note (project id: ${projectId}, note id: ${noteMatch[1]}).`;
    }
    if (pathname.includes("/notes")) {
      return `Notes list for a project (project id: ${projectId}).`;
    }
    return `Project overview (project id: ${projectId}).`;
  }
  return `App route: ${pathname}`;
}
