import { after, NextResponse } from "next/server";
import { requireUserId } from "@/lib/auth-user";
import { fullReindexUser } from "@/lib/workspace-rag";

export async function POST() {
  const r = await requireUserId();
  if ("error" in r) return r.error;

  const uid = r.userId;
  after(async () => {
    try {
      await fullReindexUser(uid);
    } catch (e) {
      console.error("[agent/reindex]", e);
    }
  });

  return NextResponse.json({
    ok: true,
    message: "Reindex started in the background. Give it a few seconds, then ask again.",
  });
}
