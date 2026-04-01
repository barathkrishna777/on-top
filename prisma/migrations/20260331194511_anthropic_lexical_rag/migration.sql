/*
  Warnings:

  - You are about to drop the column `openaiApiKey` on the `User` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT,
    "email" TEXT NOT NULL,
    "emailVerified" DATETIME,
    "image" TEXT,
    "passwordHash" TEXT,
    "githubAccessToken" TEXT,
    "anthropicApiKey" TEXT
);
INSERT INTO "new_User" ("email", "emailVerified", "githubAccessToken", "id", "image", "name", "passwordHash") SELECT "email", "emailVerified", "githubAccessToken", "id", "image", "name", "passwordHash" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE TABLE "new_WorkspaceChunk" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "projectId" TEXT,
    "sourceType" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "chunkIndex" INTEGER NOT NULL,
    "sourceLabel" TEXT NOT NULL DEFAULT '',
    "content" TEXT NOT NULL,
    "embedding" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WorkspaceChunk_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WorkspaceChunk_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_WorkspaceChunk" ("chunkIndex", "content", "createdAt", "embedding", "id", "projectId", "sourceId", "sourceLabel", "sourceType", "updatedAt", "userId") SELECT "chunkIndex", "content", "createdAt", "embedding", "id", "projectId", "sourceId", "sourceLabel", "sourceType", "updatedAt", "userId" FROM "WorkspaceChunk";
DROP TABLE "WorkspaceChunk";
ALTER TABLE "new_WorkspaceChunk" RENAME TO "WorkspaceChunk";
CREATE INDEX "WorkspaceChunk_userId_idx" ON "WorkspaceChunk"("userId");
CREATE INDEX "WorkspaceChunk_userId_projectId_idx" ON "WorkspaceChunk"("userId", "projectId");
CREATE UNIQUE INDEX "WorkspaceChunk_sourceType_sourceId_chunkIndex_key" ON "WorkspaceChunk"("sourceType", "sourceId", "chunkIndex");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
