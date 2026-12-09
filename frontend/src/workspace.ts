import type { CalendarEvent, OrganisedNote } from "./api";

const supportedApps = [
  {
    id: "word",
    label: "Microsoft Word",
    platforms: ["windows", "mac", "other"],
  },
  { id: "notepad", label: "Text files", platforms: ["windows", "mac", "other"] },
  { id: "sticky-notes", label: "Sticky Notes", platforms: ["windows"] },
  { id: "apple-notes", label: "Notes", platforms: ["mac"] },
] as const;

export const scanApps = supportedApps;

export const scanFileTypes = [
  { id: "docx", label: "Word (.docx)" },
  { id: "txt", label: "Plain text (.txt)" },
  { id: "md", label: "Markdown (.md)" },
] as const;

type ScanApp = (typeof scanApps)[number]["id"];
type ScanFileType = (typeof scanFileTypes)[number]["id"];

export type FolderExclusion = { path: string; label: string };

export interface Settings {
  apps: ScanApp[];
  fileTypes: ScanFileType[];
  excludedFolders: FolderExclusion[];
  recent: boolean;
  skipSeen: boolean;
  folder: string;
}

export const settingsKey = "mollusc.scan-settings";
const defaults: Settings = {
  apps: scanApps.map((app) => app.id),
  fileTypes: scanFileTypes.map((fileType) => fileType.id),
  excludedFolders: ["AppData", "node_modules", ".git"].map((path) => ({
    path,
    label: path,
  })),
  recent: true,
  skipSeen: true,
  folder: "",
};

export function loadSettings(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(settingsKey) ?? "{}");
    const appIds = saved.apps;
    const fileTypeIds = saved.fileTypes;
    return {
      apps: Array.isArray(appIds)
        ? defaults.apps.filter((id) => appIds.includes(id))
        : defaults.apps.filter((id) =>
            id === "word" ? saved.documents !== false : saved.notes !== false,
          ),
      fileTypes: Array.isArray(fileTypeIds)
        ? defaults.fileTypes.filter((id) => fileTypeIds.includes(id))
        : defaults.fileTypes,
      excludedFolders: loadFolderExclusions(saved.excludedFolders),
      recent:
        typeof saved.recent === "boolean" ? saved.recent : defaults.recent,
      skipSeen:
        saved.hashHistoryVersion === 2 && typeof saved.skipSeen === "boolean"
          ? saved.skipSeen
          : defaults.skipSeen,
      folder: typeof saved.folder === "string" ? saved.folder : defaults.folder,
    };
  } catch {
    return defaults;
  }
}

export function folderLabel(path: string) {
  const segments = path
    .trim()
    .split(/[/\\]+/)
    .filter(Boolean);
  return segments[segments.length - 1] ?? path.trim();
}

function loadFolderExclusions(saved: unknown): FolderExclusion[] {
  if (typeof saved === "string") {
    return saved
      .split(/\r?\n/)
      .map((path) => path.trim())
      .filter(Boolean)
      .map((path) => ({ path, label: folderLabel(path) }));
  }
  if (Array.isArray(saved)) {
    return saved
      .filter((entry) => typeof entry?.path === "string" && entry.path.trim())
      .map((entry) => ({
        path: entry.path.trim(),
        label:
          (typeof entry.label === "string" && entry.label.trim()) ||
          folderLabel(entry.path),
      }));
  }
  return defaults.excludedFolders;
}

export function normalisePath(path: string) {
  return path
    .trim()
    .replace(/[/\\]+/g, "/")
    .replace(/\/$/, "")
    .toLowerCase();
}

function downloadFile(filename: string, contents: string, type: string) {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function calendarDate(date: Date) {
  return date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}

function calendarText(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

// Older model responses sometimes repeat scheduling fields in the title.
export function calendarTitle(title: string) {
  const date = /\b\d{4}-\d{2}-\d{2}\b/g;
  const clock = /\b\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]m)?\b/gi;
  const cleaned = title
    .replace(/\s*\(([^()]*)\)\s*$/, (suffix, contents: string) => {
      const remainder = contents
        .replace(date, "")
        .replace(clock, "")
        .replace(/\b(?:UTC|GMT|at|on)\b/gi, "")
        .replace(/[\s,;:+/\u2014\u2013-]/g, "");
      return !remainder && /\d/.test(contents) ? "" : suffix;
    })
    .replace(
      /\s+(?:on\s+)?\d{4}-\d{2}-\d{2}(?:\s+(?:at\s+)?\d{1,2}:\d{2})?\s*$/i,
      "",
    )
    .replace(/\s+(?:at\s+)?\d{1,2}:\d{2}(?:\s*[ap]m)?\s*$/i, "")
    .trim();
  return cleaned || title;
}

export function downloadCalendar(
  event: CalendarEvent,
  sourceCreatedAt?: string,
) {
  const unknown =
    !event.start ||
    event.dateSource === "source" ||
    event.dateSource === "unknown";
  let start = event.start;
  let fallbackDescription = "";
  if (unknown) {
    if (!sourceCreatedAt)
      throw new Error(
        "The source creation date is required to export this undated event.",
      );
    const created = new Date(sourceCreatedAt);
    if (Number.isNaN(created.getTime()))
      throw new Error("The source creation date is invalid.");
    const parts = new Intl.DateTimeFormat("en-GB", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone: event.timeZone,
    }).formatToParts(created);
    const value = (type: string) =>
      parts.find((part) => part.type === type)!.value;
    start = `${value("year")}-${value("month")}-${value("day")}T00:00:00`;
    fallbackDescription =
      "\nEvent date unknown. DTSTART is a placeholder: midnight on the source file's creation date. This is not the scheduled event date.";
  }
  if (!start) throw new Error("An export start date is required.");
  const timestamp = (name: string, value: string) => {
    if (/(Z|[+-]\d{2}:?\d{2})$/.test(value))
      return name + ":" + calendarDate(new Date(value));
    return (
      name +
      ";TZID=" +
      event.timeZone +
      ":" +
      value
        .replace(/[-:]/g, "")
        .replace(/\.\d+$/, "")
        .padEnd(15, "0")
    );
  };
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Mollusc//Workspace//EN",
    "BEGIN:VEVENT",
    "UID:" + event.findingId + "@mollusc.local",
    "DTSTAMP:" + calendarDate(new Date()),
    timestamp("DTSTART", start),
    ...(!unknown && event.end ? [timestamp("DTEND", event.end)] : []),
    ...(unknown ? ["X-MOLLUSC-DATE-UNKNOWN:TRUE"] : []),
    "SUMMARY:" +
      calendarText(
        (unknown ? "[Date unknown] " : "") + calendarTitle(event.title),
      ),
    "DESCRIPTION:" +
      calendarText(
        event.description +
          fallbackDescription +
          (event.participants.length
            ? "\nParticipants: " + event.participants.join(", ")
            : ""),
      ),
    ...(event.location ? ["LOCATION:" + calendarText(event.location)] : []),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ];
  downloadFile(
    "calendar-event.ics",
    lines
      .map((line) => {
        let folded = "",
          bytes = 0;
        for (const character of line) {
          const size = new TextEncoder().encode(character).length;
          if (bytes + size > 75) {
            folded += "\r\n ";
            bytes = 1;
          }
          folded += character;
          bytes += size;
        }
        return folded;
      })
      .join("\r\n"),
    "text/calendar;charset=utf-8",
  );
}

export function downloadNote(note: OrganisedNote, title: string) {
  const slug = title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, "-")
    .replace(/^-|-$/g, "");
  const filename = slug ? slug.slice(0, 120) : "organised-note";
  const safeFilename = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(filename)
    ? filename + "-note"
    : filename;
  downloadFile(
    `${safeFilename}.txt`,
    `${title}\n\n${note.body}\n`,
    "text/plain;charset=utf-8",
  );
}
