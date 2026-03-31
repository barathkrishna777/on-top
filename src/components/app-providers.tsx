"use client";

import { SessionProvider } from "next-auth/react";
import type { Session } from "next-auth";
import { AppShell } from "@/components/app-shell";

export function AppProviders({
  children,
  session,
}: {
  children: React.ReactNode;
  session: Session | null;
}) {
  return (
    <SessionProvider session={session}>
      <AppShell>{children}</AppShell>
    </SessionProvider>
  );
}
