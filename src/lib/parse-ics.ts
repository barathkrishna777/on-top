export type ParsedEvent = {
  icsUid: string;
  summary: string;
  startAt: Date;
  endAt: Date;
  allDay: boolean;
};

const MAX_EVENTS = 5000;

/** Strip BOM / leading NULs (some exports); keep body intact for the parser. */
export function normalizeIcsText(text: string): string {
  return text.replace(/^\uFEFF/, "").replace(/^\u0000+/, "");
}

function unfoldIcsLines(text: string): string[] {
  const raw = normalizeIcsText(text).replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  const out: string[] = [];
  for (let i = 0; i < raw.length; i++) {
    let line = raw[i] ?? "";
    while (i + 1 < raw.length && /^[ \t]/.test(raw[i + 1] ?? "")) {
      line += (raw[i + 1] ?? "").slice(1);
      i++;
    }
    out.push(line);
  }
  return out;
}

/** Split top-level VEVENT components (handles nested VALARM etc.). */
function extractVeventBlocks(text: string): string[] {
  const lines = unfoldIcsLines(text);
  const blocks: string[] = [];
  let current: string[] = [];
  let depth = 0;
  for (const line of lines) {
    if (line === "BEGIN:VEVENT") {
      if (depth === 0) current = [line];
      else current.push(line);
      depth++;
    } else if (line === "END:VEVENT") {
      if (depth > 0) {
        current.push(line);
        depth--;
        if (depth === 0) {
          blocks.push(current.join("\r\n"));
          current = [];
        }
      }
    } else if (depth > 0) {
      current.push(line);
    }
  }
  return blocks;
}

function coerceDate(v: unknown): Date | null {
  if (v instanceof Date && !Number.isNaN(v.getTime())) return v;
  if (v == null) return null;
  if (typeof v === "string" || typeof v === "number") {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (
    typeof v === "object" &&
    "getTime" in v &&
    typeof (v as Date).getTime === "function"
  ) {
    const d = new Date((v as Date).getTime());
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

function summaryText(event: Record<string, unknown>): string {
  const s = event.summary;
  if (typeof s === "string") return s;
  if (s && typeof s === "object" && "val" in s) {
    return String((s as { val?: string }).val ?? "");
  }
  return "(no title)";
}

function walkVevents(
  node: unknown,
  visit: (ev: Record<string, unknown>) => void
): void {
  if (node == null || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) walkVevents(item, visit);
    return;
  }
  const obj = node as Record<string, unknown>;
  if (obj.type === "VEVENT") {
    visit(obj);
    return;
  }
  for (const key of Object.keys(obj)) {
    if (key === "params") continue;
    const child = obj[key];
    if (child != null && typeof child === "object") walkVevents(child, visit);
  }
}

type ExpandedInstance = {
  start: Date;
  end: Date;
  summary?: string;
  isFullDay?: boolean;
};

type ExpandFn =
  | ((
      event: Record<string, unknown>,
      opts: { from: Date; to: Date; expandOngoing?: boolean }
    ) => ExpandedInstance[])
  | undefined;

function collectEventsFromTree(
  data: unknown,
  expandRecurringEvent: ExpandFn
): ParsedEvent[] {
  const rangeTo = new Date();
  rangeTo.setFullYear(rangeTo.getFullYear() + 6);
  const rangeFrom = new Date();
  rangeFrom.setFullYear(rangeFrom.getFullYear() - 2);

  const out: ParsedEvent[] = [];

  walkVevents(data, (event) => {
    if (out.length >= MAX_EVENTS) return;

    let instances: ExpandedInstance[] = [];
    if (typeof expandRecurringEvent === "function") {
      try {
        instances = expandRecurringEvent(event, {
          from: rangeFrom,
          to: rangeTo,
          expandOngoing: true,
        });
      } catch {
        instances = [];
      }
    }

    if (!instances.length) {
      const start = coerceDate(event.start);
      if (!start) return;
      const isFullDay =
        event.datetype === "date" ||
        Boolean((event.start as { dateOnly?: boolean } | undefined)?.dateOnly);
      let end = coerceDate(event.end);
      if (!end) {
        end = new Date(
          start.getTime() + (isFullDay ? 24 * 60 * 60 * 1000 : 60 * 60 * 1000)
        );
      }
      instances = [
        {
          start,
          end,
          summary: summaryText(event),
          isFullDay,
        },
      ];
    }

    const baseUid = String(event.uid ?? `evt_${out.length}`);
    const title = summaryText(event);

    for (let i = 0; i < instances.length; i++) {
      if (out.length >= MAX_EVENTS) break;
      const inst = instances[i];
      if (!inst?.start || !inst?.end) continue;
      const icsUid = `${baseUid}_${inst.start.getTime()}_${i}`;
      out.push({
        icsUid,
        summary: String(inst.summary ?? (title || "(no title)")),
        startAt: inst.start,
        endAt: inst.end,
        allDay: Boolean(inst.isFullDay),
      });
    }
  });

  return out;
}

function resolveNodeIcal(
  mod: Record<string, unknown>
): {
  parseICS: (s: string) => unknown;
  expandRecurringEvent: ExpandFn;
} {
  const inner = (mod.default ?? mod) as Record<string, unknown>;
  const parseICS = (
    typeof mod.parseICS === "function" ? mod.parseICS : inner.parseICS
  ) as (s: string) => unknown;
  const expandRecurringEvent = (
    typeof mod.expandRecurringEvent === "function"
      ? mod.expandRecurringEvent
      : inner.expandRecurringEvent
  ) as ExpandFn;
  return { parseICS, expandRecurringEvent };
}

/**
 * Parse ICS; on full-file parse errors (common with some Google exports), fall back to
 * parsing each VEVENT in isolation so one bad block does not reject the whole file.
 */
export async function parseIcsString(text: string): Promise<ParsedEvent[]> {
  const normalized = normalizeIcsText(text);
  if (!normalized.trim()) {
    throw new Error("Empty calendar file");
  }

  const mod = (await import("node-ical")) as Record<string, unknown>;
  const { parseICS, expandRecurringEvent } = resolveNodeIcal(mod);

  try {
    const data = parseICS(normalized);
    return collectEventsFromTree(data, expandRecurringEvent);
  } catch {
    // Whole-calendar parse failed (e.g. duplicate DTSTART in one VEVENT trips node-ical).
  }

  const blocks = extractVeventBlocks(normalized);
  if (blocks.length === 0) {
    throw new Error("Could not parse ICS and no VEVENT blocks were found");
  }

  const merged: ParsedEvent[] = [];
  const seen = new Set<string>();

  for (const block of blocks) {
    try {
      const wrapped =
        "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nCALSCALE:GREGORIAN\r\nPRODID:-//ontop//vevent-split//EN\r\n" +
        block +
        "\r\nEND:VCALENDAR";
      const data = parseICS(wrapped);
      const chunk = collectEventsFromTree(data, expandRecurringEvent);
      for (const ev of chunk) {
        if (seen.has(ev.icsUid)) continue;
        seen.add(ev.icsUid);
        merged.push(ev);
        if (merged.length >= MAX_EVENTS) break;
      }
    } catch {
      /* skip unreadable VEVENT */
    }
    if (merged.length >= MAX_EVENTS) break;
  }

  if (merged.length === 0) {
    throw new Error(
      "No events could be read from this file. It may be corrupted, not iCalendar format, or every event failed to parse."
    );
  }

  return merged;
}
