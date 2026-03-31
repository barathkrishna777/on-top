import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    "better-sqlite3",
    "@prisma/adapter-better-sqlite3",
    "@prisma/client",
    // node-ical → rrule-temporal uses BigInt; bundling breaks it (e.g. "e.BigInt is not a function").
    "node-ical",
    "rrule-temporal",
    "temporal-polyfill",
  ],
};

export default nextConfig;
