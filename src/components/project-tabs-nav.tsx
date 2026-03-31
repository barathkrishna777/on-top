"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

function tabIsActive(pathname: string, href: string): boolean {
  if (pathname === href) return true;
  if (href.endsWith("/notes")) return pathname.startsWith(`${href}/`);
  return false;
}

export function ProjectTabsNav({
  tabs,
}: {
  tabs: { href: string; label: string }[];
}) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-wrap gap-2" aria-label="Project sections">
      {tabs.map((t) => {
        const active = tabIsActive(pathname, t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-md border px-4 py-2 text-sm font-medium transition-all duration-200",
              active
                ? "border-[var(--accent)]/80 bg-gradient-to-br from-[var(--accent)]/22 to-[var(--splash-dim)] text-[var(--foreground)] shadow-[0_0_28px_-12px_var(--accent-glow),0_0_24px_-14px_var(--splash-glow)]"
                : "border-[var(--border)] text-[var(--muted-foreground)] hover:border-[var(--accent)]/35 hover:bg-[var(--accent-dim)] hover:text-[var(--foreground)]"
            )}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
