import path from "node:path";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

function sqliteFilePath(): string {
  const raw = process.env.DATABASE_URL ?? "file:./dev.db";
  if (raw === ":memory:") return ":memory:";
  if (raw.startsWith("file:")) {
    const p = raw.slice("file:".length).replace(/^\/+/, "");
    return path.isAbsolute(p)
      ? p
      : path.resolve(/* turbopackIgnore: true */ process.cwd(), p);
  }
  return path.resolve(/* turbopackIgnore: true */ process.cwd(), raw);
}

const adapter = new PrismaBetterSqlite3({
  url: sqliteFilePath(),
});

export const prisma =
  globalForPrisma.prisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
