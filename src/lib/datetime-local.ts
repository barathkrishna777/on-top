import { format, isValid } from "date-fns";

/**
 * Parses `<input type="datetime-local" />` as the user's local wall clock and
 * returns a UTC ISO string. (Sending `YYYY-MM-DDTHH:mm` raw makes Node treat
 * it as UTC and shifts the instant wrong for most timezones.)
 */
export function dueAtToIsoFromDatetimeLocal(
  value: string | null | undefined
): string | null {
  if (value == null) return null;
  const s = String(value).trim();
  if (!s) return null;
  const m =
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(s);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  const h = Number(m[4]);
  const min = Number(m[5]);
  const sec = m[6] ? Number(m[6]) : 0;
  const dt = new Date(y, mo, d, h, min, sec, 0);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toISOString();
}

/** Prefill `datetime-local` from an ISO string from the API. */
export function isoToDatetimeLocalValue(
  iso: string | null | undefined
): string {
  if (iso == null || !String(iso).trim()) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

/** Human-readable due line in the user's local timezone. */
export function formatDueLabel(iso: string | null | undefined): string | null {
  if (iso == null || String(iso).trim() === "") return null;
  const d = new Date(iso);
  if (!isValid(d)) return null;
  return format(d, "MMM d, yyyy · h:mm a");
}
