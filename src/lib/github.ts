export type CommitRow = {
  sha: string;
  message: string;
  author: string;
  date: string;
  url: string;
};

function githubHeaders(token?: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export async function fetchRepoDefaultBranch(
  owner: string,
  repo: string,
  token?: string | null
): Promise<{ defaultBranch: string } | { error: string }> {
  const headers = githubHeaders(token);
  try {
    const res = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
      { headers, next: { revalidate: 300 } }
    );
    if (res.status === 404) {
      return { error: "Repository not found or private (add a token in settings)." };
    }
    if (!res.ok) {
      return { error: `GitHub returned ${res.status}` };
    }
    const data = (await res.json()) as { default_branch?: string };
    const defaultBranch = data.default_branch ?? "main";
    return { defaultBranch };
  } catch {
    return { error: "Failed to reach GitHub" };
  }
}

const BRANCH_PAGE = 100;

export async function fetchRepoBranchNames(
  owner: string,
  repo: string,
  token?: string | null
): Promise<{ branches: string[]; error?: string }> {
  const headers = githubHeaders(token);
  const names: string[] = [];
  try {
    for (let page = 1; page <= 3; page++) {
      const url = new URL(
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/branches`
      );
      url.searchParams.set("per_page", String(BRANCH_PAGE));
      url.searchParams.set("page", String(page));
      const res = await fetch(url.toString(), { headers, next: { revalidate: 120 } });
      if (res.status === 404) {
        return { branches: [], error: "Repository not found or private (add a token in settings)." };
      }
      if (!res.ok) {
        return { branches: [], error: `GitHub returned ${res.status}` };
      }
      const data = (await res.json()) as { name: string }[];
      for (const b of data) names.push(b.name);
      if (data.length < BRANCH_PAGE) break;
    }
    return { branches: names };
  } catch {
    return { branches: [], error: "Failed to reach GitHub" };
  }
}

export async function fetchRepoCommits(
  owner: string,
  repo: string,
  token?: string | null,
  branch?: string | null
): Promise<{ commits: CommitRow[]; error?: string }> {
  const headers = githubHeaders(token);

  try {
    const url = new URL(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits`
    );
    url.searchParams.set("per_page", "3");
    const ref = branch?.trim();
    if (ref) url.searchParams.set("sha", ref);

    const res = await fetch(url.toString(), { headers, next: { revalidate: 120 } });

    if (res.status === 404) {
      return { commits: [], error: "Repository not found or private (add a token in settings)." };
    }
    if (!res.ok) {
      return { commits: [], error: `GitHub returned ${res.status}` };
    }

    const data = (await res.json()) as Array<{
      sha: string;
      commit: { message: string; author?: { name?: string; date?: string } };
      html_url: string;
    }>;

    const commits: CommitRow[] = data.slice(0, 3).map((c) => ({
      sha: c.sha.slice(0, 7),
      message: c.commit.message.split("\n")[0] ?? c.commit.message,
      author: c.commit.author?.name ?? "unknown",
      date: c.commit.author?.date ?? new Date().toISOString(),
      url: c.html_url,
    }));

    return { commits };
  } catch {
    return { commits: [], error: "Failed to reach GitHub" };
  }
}

export function parseOwnerRepo(input: string): { owner: string; repo: string } | null {
  const s = input.trim().replace(/^https?:\/\/github\.com\//i, "");
  const parts = s.split("/").filter(Boolean);
  if (parts.length < 2) return null;
  const owner = parts[0];
  const repo = parts[1].replace(/\.git$/, "");
  if (!/^[a-zA-Z0-9_.-]+$/.test(owner) || !/^[a-zA-Z0-9_.-]+$/.test(repo)) {
    return null;
  }
  return { owner, repo };
}
