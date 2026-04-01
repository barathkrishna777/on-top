-- AlterTable
ALTER TABLE "User" ADD COLUMN "openaiApiKey" TEXT;

-- CreateTable
CREATE TABLE "WorkspaceChunk" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "projectId" TEXT,
    "sourceType" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "chunkIndex" INTEGER NOT NULL,
    "sourceLabel" TEXT NOT NULL DEFAULT '',
    "content" TEXT NOT NULL,
    "embedding" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WorkspaceChunk_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WorkspaceChunk_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "WorkspaceChunk_userId_idx" ON "WorkspaceChunk"("userId");

-- CreateIndex
CREATE INDEX "WorkspaceChunk_userId_projectId_idx" ON "WorkspaceChunk"("userId", "projectId");

-- CreateIndex
CREATE UNIQUE INDEX "WorkspaceChunk_sourceType_sourceId_chunkIndex_key" ON "WorkspaceChunk"("sourceType", "sourceId", "chunkIndex");
