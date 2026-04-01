import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/auth-user";
import { normalizeIcsText } from "@/lib/parse-ics";
import { scheduleReindexCalendar } from "@/lib/workspace-rag-schedule";

const MAX_BYTES = 4 * 1024 * 1024;

/** Google Takeout / macOS often uploads a .zip; `File.text()` still yields binary at start. */
function looksLikeZipLocalHeader(text: string): boolean {
  if (text.length < 4) return false;
  return (
    text.charCodeAt(0) === 0x50 &&
    text.charCodeAt(1) === 0x4b &&
    text.charCodeAt(2) === 3 &&
    text.charCodeAt(3) === 4
  );
}

export async function POST(req: Request) {
  const r = await requireUserId();
  if ("error" in r) return r.error;

  const ct = req.headers.get("content-type") ?? "";
  let text: string;
  let label = "Imported calendar";

  if (ct.includes("multipart/form-data")) {
    const form = await req.formData();
    const direct = form.get("file");
    const l = form.get("label");
    if (typeof l === "string" && l.trim()) label = l.trim();
    let upload: File | null = direct instanceof File ? direct : null;
    if (!upload) {
      for (const [, v] of form.entries()) {
        if (v instanceof File && v.size > 0) {
          upload = v;
          break;
        }
      }
    }
    if (!upload) {
      return NextResponse.json(
        { error: 'Add a file (field name "file" or any file part)' },
        { status: 400 }
      );
    }
    if (upload.size > MAX_BYTES) {
      return NextResponse.json({ error: "File too large (max 4MB)" }, { status: 400 });
    }
    text = normalizeIcsText(await upload.text());
  } else if (ct.includes("application/json")) {
    const body = await req.json().catch(() => ({}));
    const icsUrl = typeof body.icsUrl === "string" ? body.icsUrl.trim() : "";
    if (icsUrl) {
      let u: URL;
      try {
        u = new URL(icsUrl);
      } catch {
        return NextResponse.json({ error: "Invalid calendar URL" }, { status: 400 });
      }
      if (u.protocol !== "https:") {
        return NextResponse.json(
          {
            error:
              "Only https:// URLs are allowed. In Google Calendar use “Secret address in iCal format”.",
          },
          { status: 400 }
        );
      }
      const h = u.hostname.toLowerCase();
      if (
        h === "localhost" ||
        h === "127.0.0.1" ||
        h.startsWith("192.168.") ||
        h.endsWith(".local")
      ) {
        return NextResponse.json({ error: "That host is not allowed" }, { status: 400 });
      }
      if (body.label && String(body.label).trim()) {
        label = String(body.label).trim();
      } else {
        label = "Subscribed calendar";
      }
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 20000);
      let fetchRes: Response;
      try {
        fetchRes = await fetch(icsUrl, {
          signal: ctrl.signal,
          headers: {
            "User-Agent": "OntopCalendar/1.0",
            Accept: "text/calendar, text/plain, */*",
          },
        });
      } catch {
        clearTimeout(timer);
        return NextResponse.json(
          { error: "Could not download calendar (timeout or network error)" },
          { status: 502 }
        );
      }
      clearTimeout(timer);
      if (!fetchRes.ok) {
        return NextResponse.json(
          { error: `Calendar URL returned HTTP ${fetchRes.status}` },
          { status: 502 }
        );
      }
      const raw = await fetchRes.text();
      if (raw.length > MAX_BYTES) {
        return NextResponse.json(
          { error: "Downloaded calendar too large (max 4MB)" },
          { status: 400 }
        );
      }
      text = normalizeIcsText(raw);
    } else {
      text = normalizeIcsText(String(body.ics ?? ""));
      if (body.label && String(body.label).trim()) label = String(body.label).trim();
    }
    if (!text) {
      return NextResponse.json(
        { error: "Provide ics text, icsUrl, or upload a file" },
        { status: 400 }
      );
    }
  } else {
    return NextResponse.json({ error: "Unsupported content type" }, { status: 415 });
  }

  if (looksLikeZipLocalHeader(text)) {
    return NextResponse.json(
      {
        error:
          "This file looks like a ZIP archive. Unzip it and upload the .ics inside (e.g. calendar.ics from Google Takeout), not the whole .zip.",
      },
      { status: 400 }
    );
  }

  let parsed;
  try {
    const { parseIcsString } = await import("@/lib/parse-ics");
    parsed = await parseIcsString(text);
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    return NextResponse.json(
      { error: "Invalid ICS", detail },
      { status: 400 }
    );
  }

  if (parsed.length === 0) {
    return NextResponse.json({ error: "No events found in file" }, { status: 400 });
  }

  const source = await prisma.calendarSource.create({
    data: { userId: r.userId, label },
  });

  let created = 0;
  for (const ev of parsed) {
    try {
      await prisma.externalEvent.upsert({
        where: {
          sourceId_icsUid: { sourceId: source.id, icsUid: ev.icsUid },
        },
        create: {
          userId: r.userId,
          sourceId: source.id,
          icsUid: ev.icsUid,
          summary: ev.summary,
          startAt: ev.startAt,
          endAt: ev.endAt,
          allDay: ev.allDay,
        },
        update: {
          summary: ev.summary,
          startAt: ev.startAt,
          endAt: ev.endAt,
          allDay: ev.allDay,
        },
      });
      created += 1;
    } catch {
      /* skip duplicate race */
    }
  }

  scheduleReindexCalendar(r.userId);

  return NextResponse.json({ sourceId: source.id, label, eventsImported: created });
}
