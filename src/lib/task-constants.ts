export const TASK_PRIORITIES = [
  "URGENT",
  "HIGH",
  "MEDIUM",
  "LOW",
] as const;

export const TASK_STATUSES = ["TODO", "IN_PROGRESS", "DONE"] as const;

export type TaskPriorityValue = (typeof TASK_PRIORITIES)[number];
export type TaskStatusValue = (typeof TASK_STATUSES)[number];

/** Caret count for task cards: more ^ for higher priority; low = none. */
export function priorityUrgencyCaretCount(p: string): 0 | 1 | 2 | 3 {
  switch (p) {
    case "URGENT":
      return 3;
    case "HIGH":
      return 2;
    case "MEDIUM":
      return 1;
    default:
      return 0;
  }
}

/** Store commit/PR URLs as plain text; max length enforced server-side. */
export function sanitizeCommitUrl(input: unknown): string | null {
  if (input === null || input === undefined) return null;
  const t = String(input).trim().slice(0, 2048);
  return t.length ? t : null;
}

export function isHttpUrl(s: string | null | undefined): boolean {
  if (!s) return false;
  try {
    const u = new URL(s);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}
