import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  SOURCE_TASK,
  SOURCE_TASK_COMMENT,
  reindexCalendarEventsForUser,
  reindexNoteById,
  reindexProjectById,
  reindexReminderById,
  reindexTaskById,
  reindexTaskCommentById,
} from "@/lib/workspace-rag";

function logErr(label: string, e: unknown) {
  console.error(`[workspace-rag] ${label}`, e);
}

export function scheduleReindexNote(
  userId: string,
  projectId: string,
  noteId: string
) {
  after(async () => {
    try {
      await reindexNoteById(userId, projectId, noteId);
    } catch (e) {
      logErr("reindex note", e);
    }
  });
}

export function scheduleReindexTask(
  userId: string,
  projectId: string,
  taskId: string
) {
  after(async () => {
    try {
      await reindexTaskById(userId, projectId, taskId);
    } catch (e) {
      logErr("reindex task", e);
    }
  });
}

export function scheduleReindexReminder(
  userId: string,
  projectId: string,
  reminderId: string
) {
  after(async () => {
    try {
      await reindexReminderById(userId, projectId, reminderId);
    } catch (e) {
      logErr("reindex reminder", e);
    }
  });
}

export function scheduleReindexProject(userId: string, projectId: string) {
  after(async () => {
    try {
      await reindexProjectById(userId, projectId);
    } catch (e) {
      logErr("reindex project", e);
    }
  });
}

export function scheduleReindexTaskComment(
  userId: string,
  projectId: string,
  taskId: string,
  commentId: string
) {
  after(async () => {
    try {
      await reindexTaskCommentById(userId, projectId, taskId, commentId);
    } catch (e) {
      logErr("reindex comment", e);
    }
  });
}

export function scheduleReindexCalendar(userId: string) {
  after(async () => {
    try {
      await reindexCalendarEventsForUser(userId);
    } catch (e) {
      logErr("reindex calendar", e);
    }
  });
}

/** After task delete: remove task + comment chunks (comments are cascade-deleted). */
export function schedulePurgeTaskIndex(taskId: string, commentIds: string[]) {
  after(async () => {
    try {
      await prisma.workspaceChunk.deleteMany({
        where: {
          OR: [
            { sourceType: SOURCE_TASK, sourceId: taskId },
            ...commentIds.map((id) => ({
              sourceType: SOURCE_TASK_COMMENT,
              sourceId: id,
            })),
          ],
        },
      });
    } catch (e) {
      logErr("purge task index", e);
    }
  });
}

export function scheduleDeleteChunks(sourceType: string, sourceId: string) {
  after(async () => {
    try {
      await prisma.workspaceChunk.deleteMany({
        where: { sourceType, sourceId },
      });
    } catch (e) {
      logErr(`delete chunks ${sourceType}`, e);
    }
  });
}
