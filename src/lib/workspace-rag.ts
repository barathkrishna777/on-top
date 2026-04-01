import { prisma } from "@/lib/prisma";
import { anthropicChat } from "@/lib/anthropic-api";
import { splitIntoChunks } from "@/lib/text-chunk";
import { lexicalScore } from "@/lib/lexical-retrieval";

export const SOURCE_PROJECT = "project";
export const SOURCE_NOTE = "note";
export const SOURCE_TASK = "task";
export const SOURCE_REMINDER = "reminder";
export const SOURCE_TASK_COMMENT = "task_comment";
export const SOURCE_CALENDAR_EVENT = "calendar_event";

const MAX_FETCH_CHUNKS = 4000;
const TOP_K = 14;
const MAX_CONTEXT_CHARS = 12000;

export async function deleteChunksBySource(
  sourceType: string,
  sourceId: string
): Promise<void> {
  await prisma.workspaceChunk.deleteMany({
    where: { sourceType, sourceId },
  });
}

export async function replaceChunks(params: {
  userId: string;
  projectId: string | null;
  sourceType: string;
  sourceId: string;
  sourceLabel: string;
  chunkTexts: string[];
}): Promise<void> {
  await deleteChunksBySource(params.sourceType, params.sourceId);
  if (params.chunkTexts.length === 0) return;
  await prisma.workspaceChunk.createMany({
    data: params.chunkTexts.map((content, chunkIndex) => ({
      userId: params.userId,
      projectId: params.projectId,
      sourceType: params.sourceType,
      sourceId: params.sourceId,
      chunkIndex,
      sourceLabel: params.sourceLabel,
      content,
      embedding: null,
    })),
  });
}

function taskToText(task: {
  title: string;
  body: string;
  status: string;
  priority: string;
  dueAt: Date | null;
}): string {
  const lines = [
    `Task: ${task.title}`,
    `Status: ${task.status}`,
    `Priority: ${task.priority}`,
    task.body.trim() ? `Details:\n${task.body}` : "",
    task.dueAt ? `Due: ${task.dueAt.toISOString()}` : "",
  ];
  return lines.filter(Boolean).join("\n");
}

export async function reindexNoteById(
  userId: string,
  projectId: string,
  noteId: string
): Promise<void> {
  const note = await prisma.note.findFirst({
    where: { id: noteId, projectId, project: { userId } },
  });
  if (!note) {
    await deleteChunksBySource(SOURCE_NOTE, noteId);
    return;
  }
  const label = `Note — ${note.title}`;
  const text = `${note.title}\n\n${note.content}`;
  await replaceChunks({
    userId,
    projectId,
    sourceType: SOURCE_NOTE,
    sourceId: note.id,
    sourceLabel: label,
    chunkTexts: splitIntoChunks(text),
  });
}

export async function reindexTaskById(
  userId: string,
  projectId: string,
  taskId: string
): Promise<void> {
  const task = await prisma.task.findFirst({
    where: { id: taskId, projectId, project: { userId } },
  });
  if (!task) {
    await deleteChunksBySource(SOURCE_TASK, taskId);
    return;
  }
  await replaceChunks({
    userId,
    projectId,
    sourceType: SOURCE_TASK,
    sourceId: task.id,
    sourceLabel: `Task — ${task.title}`,
    chunkTexts: splitIntoChunks(taskToText(task)),
  });
}

export async function reindexReminderById(
  userId: string,
  projectId: string,
  reminderId: string
): Promise<void> {
  const reminder = await prisma.reminder.findFirst({
    where: { id: reminderId, projectId, project: { userId } },
  });
  if (!reminder) {
    await deleteChunksBySource(SOURCE_REMINDER, reminderId);
    return;
  }
  const text = `Reminder: ${reminder.title}\nFire at: ${reminder.fireAt.toISOString()}`;
  await replaceChunks({
    userId,
    projectId,
    sourceType: SOURCE_REMINDER,
    sourceId: reminder.id,
    sourceLabel: `Reminder — ${reminder.title}`,
    chunkTexts: splitIntoChunks(text),
  });
}

export async function reindexProjectById(
  userId: string,
  projectId: string
): Promise<void> {
  const project = await prisma.project.findFirst({
    where: { id: projectId, userId },
  });
  if (!project) {
    await deleteChunksBySource(SOURCE_PROJECT, projectId);
    return;
  }
  const text = `Project: ${project.title}\n\n${project.description || ""}`.trim();
  await replaceChunks({
    userId,
    projectId,
    sourceType: SOURCE_PROJECT,
    sourceId: project.id,
    sourceLabel: `Project — ${project.title}`,
    chunkTexts: splitIntoChunks(text),
  });
}

export async function reindexTaskCommentById(
  userId: string,
  projectId: string,
  taskId: string,
  commentId: string
): Promise<void> {
  const comment = await prisma.taskComment.findFirst({
    where: {
      id: commentId,
      taskId,
      task: { projectId, project: { userId } },
    },
    include: { task: { select: { title: true } } },
  });
  if (!comment) {
    await deleteChunksBySource(SOURCE_TASK_COMMENT, commentId);
    return;
  }
  const text = `Comment on task "${comment.task.title}":\n${comment.body}`;
  await replaceChunks({
    userId,
    projectId,
    sourceType: SOURCE_TASK_COMMENT,
    sourceId: comment.id,
    sourceLabel: `Comment — ${comment.task.title}`,
    chunkTexts: splitIntoChunks(text),
  });
}

export async function reindexCalendarEventsForUser(userId: string): Promise<void> {
  await prisma.workspaceChunk.deleteMany({
    where: { userId, sourceType: SOURCE_CALENDAR_EVENT },
  });
  const events = await prisma.externalEvent.findMany({
    where: { userId },
    orderBy: { startAt: "asc" },
  });
  for (const ev of events) {
    const label = ev.summary.trim() || "(Untitled event)";
    const text = [
      `Calendar: ${label}`,
      `Start: ${ev.startAt.toISOString()}`,
      `End: ${ev.endAt.toISOString()}`,
      ev.allDay ? "All day" : "",
    ]
      .filter(Boolean)
      .join("\n");
    await replaceChunks({
      userId,
      projectId: null,
      sourceType: SOURCE_CALENDAR_EVENT,
      sourceId: ev.id,
      sourceLabel: `Calendar — ${label}`,
      chunkTexts: splitIntoChunks(text),
    });
  }
}

export async function fullReindexUser(userId: string): Promise<{ ok: true }> {
  await prisma.workspaceChunk.deleteMany({ where: { userId } });

  const projects = await prisma.project.findMany({
    where: { userId },
    include: {
      notes: true,
      reminders: true,
      tasks: { include: { comments: true } },
    },
  });

  for (const p of projects) {
    const projText = `Project: ${p.title}\n\n${p.description || ""}`.trim();
    await replaceChunks({
      userId,
      projectId: p.id,
      sourceType: SOURCE_PROJECT,
      sourceId: p.id,
      sourceLabel: `Project — ${p.title}`,
      chunkTexts: splitIntoChunks(projText),
    });

    for (const n of p.notes) {
      const text = `${n.title}\n\n${n.content}`;
      await replaceChunks({
        userId,
        projectId: p.id,
        sourceType: SOURCE_NOTE,
        sourceId: n.id,
        sourceLabel: `Note — ${n.title}`,
        chunkTexts: splitIntoChunks(text),
      });
    }

    for (const t of p.tasks) {
      await replaceChunks({
        userId,
        projectId: p.id,
        sourceType: SOURCE_TASK,
        sourceId: t.id,
        sourceLabel: `Task — ${t.title}`,
        chunkTexts: splitIntoChunks(taskToText(t)),
      });
      for (const c of t.comments) {
        const ctext = `Comment on task "${t.title}":\n${c.body}`;
        await replaceChunks({
          userId,
          projectId: p.id,
          sourceType: SOURCE_TASK_COMMENT,
          sourceId: c.id,
          sourceLabel: `Comment — ${t.title}`,
          chunkTexts: splitIntoChunks(ctext),
        });
      }
    }

    for (const r of p.reminders) {
      const rtext = `Reminder: ${r.title}\nFire at: ${r.fireAt.toISOString()}`;
      await replaceChunks({
        userId,
        projectId: p.id,
        sourceType: SOURCE_REMINDER,
        sourceId: r.id,
        sourceLabel: `Reminder — ${r.title}`,
        chunkTexts: splitIntoChunks(rtext),
      });
    }
  }

  const events = await prisma.externalEvent.findMany({
    where: { userId },
    orderBy: { startAt: "asc" },
  });
  for (const ev of events) {
    const label = ev.summary.trim() || "(Untitled event)";
    const text = [
      `Calendar: ${label}`,
      `Start: ${ev.startAt.toISOString()}`,
      `End: ${ev.endAt.toISOString()}`,
      ev.allDay ? "All day" : "",
    ]
      .filter(Boolean)
      .join("\n");
    await replaceChunks({
      userId,
      projectId: null,
      sourceType: SOURCE_CALENDAR_EVENT,
      sourceId: ev.id,
      sourceLabel: `Calendar — ${label}`,
      chunkTexts: splitIntoChunks(text),
    });
  }

  return { ok: true };
}

export type RetrievedChunk = {
  sourceType: string;
  sourceId: string;
  sourceLabel: string;
  content: string;
  score: number;
};

export async function retrieveChunksForQuery(options: {
  userId: string;
  projectId?: string | null;
  query: string;
}): Promise<RetrievedChunk[]> {
  const where =
    options.projectId != null && options.projectId !== ""
      ? {
          userId: options.userId,
          OR: [
            { projectId: options.projectId },
            {
              projectId: null,
              sourceType: SOURCE_CALENDAR_EVENT,
            },
          ],
        }
      : { userId: options.userId };

  const rows = await prisma.workspaceChunk.findMany({
    where,
    select: {
      content: true,
      sourceType: true,
      sourceId: true,
      sourceLabel: true,
      updatedAt: true,
    },
    orderBy: { updatedAt: "desc" },
    take: MAX_FETCH_CHUNKS,
  });

  if (rows.length === 0) return [];

  const q = options.query.trim().slice(0, 8000);

  const scored = rows.map((r) => {
    const haystack = `${r.sourceLabel}\n${r.content}`;
    return {
      sourceType: r.sourceType,
      sourceId: r.sourceId,
      sourceLabel: r.sourceLabel || r.sourceType,
      content: r.content,
      score: lexicalScore(q, haystack),
      updatedAt: r.updatedAt,
    };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.updatedAt.getTime() - a.updatedAt.getTime();
  });

  return scored.slice(0, TOP_K).map((row) => ({
    sourceType: row.sourceType,
    sourceId: row.sourceId,
    sourceLabel: row.sourceLabel,
    content: row.content,
    score: row.score,
  }));
}

export async function runWorkspaceChat(options: {
  userId: string;
  projectId?: string | null;
  pageContext?: string | null;
  messages: { role: "user" | "assistant" | "system"; content: string }[];
  apiKey: string;
}): Promise<{
  reply: string;
  sources: {
    index: number;
    type: string;
    id: string;
    label: string;
    excerpt: string;
  }[];
}> {
  const lastUser = [...options.messages]
    .reverse()
    .find((m) => m.role === "user");
  if (!lastUser) {
    throw new Error("No user message");
  }

  const retrieved = await retrieveChunksForQuery({
    userId: options.userId,
    projectId: options.projectId,
    query: lastUser.content,
  });

  const contextBlocks = retrieved.map(
    (r, i) => `[${i + 1}] (${r.sourceLabel})\n${r.content}`
  );
  let context = contextBlocks.join("\n\n---\n\n");
  if (context.length > MAX_CONTEXT_CHARS) {
    context = context.slice(0, MAX_CONTEXT_CHARS);
  }

  const extraSystem = options.messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n\n");

  const pageBlock = options.pageContext?.trim()
    ? `The user is focused on this part of the app:\n${options.pageContext.trim()}\n\nWhen they say "this page" or "here", use this context together with the retrieved snippets.`
    : "";

  const system = [
    extraSystem,
    pageBlock,
    `You are a workspace assistant (NotebookLM-style). Answer using the context snippets when they help. If something is not in the context, say so briefly. Cite sources as [1], [2], etc. when you use them.`,
    `Context:\n${context || "(No indexed workspace content yet — add notes/tasks or run reindex.)"}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const thread: { role: "user" | "assistant"; content: string }[] = [];
  for (const m of options.messages) {
    if (m.role === "user" || m.role === "assistant") {
      thread.push({ role: m.role, content: m.content });
    }
  }

  while (thread.length > 0 && thread[0].role === "assistant") {
    thread.shift();
  }
  if (thread.length === 0) {
    throw new Error("No user messages");
  }

  const reply = await anthropicChat(options.apiKey, system, thread);

  return {
    reply,
    sources: retrieved.map((r, i) => ({
      index: i + 1,
      type: r.sourceType,
      id: r.sourceId,
      label: r.sourceLabel,
      excerpt:
        r.content.slice(0, 240) + (r.content.length > 240 ? "…" : ""),
    })),
  };
}
