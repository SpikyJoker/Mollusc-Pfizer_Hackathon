import type { Finding, ScanProgress, SourceFile } from "./api";

export type FilePreview = ScanProgress["files"][number];
export interface SearchFilters {
  query: string;
  folder: string;
  type: string;
  status: string;
  tag: string;
  date: string;
  from: string;
  to: string;
  outerDate: string;
  outerFrom: string;
  outerTo: string;
  dateField: "relevant" | "modified" | "scheduled";
  match: "all" | "any";
  fileIds: string[];
  sourceMatch: "all" | "any";
  includeRelated: boolean;
  sort: "name" | "newest" | "oldest";
}

export const initialFilters: SearchFilters = {
  query: "",
  folder: "",
  type: "",
  status: "",
  tag: "",
  date: "",
  from: "",
  to: "",
  outerDate: "",
  outerFrom: "",
  outerTo: "",
  dateField: "relevant",
  match: "all",
  fileIds: [],
  sourceMatch: "any",
  includeRelated: true,
  sort: "name",
};

function normalise(value: string) {
  return value.replace(/\\/g, "/").toLowerCase();
}
function matchesText(text: string, query: string) {
  return query
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((term) => text.toLowerCase().includes(term));
}
function inFolder(folder: string | undefined, selected: string) {
  const value = normalise(folder ?? "");
  const parent = normalise(selected);
  return value === parent || value.startsWith(parent + "/");
}
function matchConditions(conditions: boolean[], mode: "all" | "any") {
  return (
    !conditions.length ||
    (mode === "all" ? conditions.every(Boolean) : conditions.some(Boolean))
  );
}
function day(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function dateBounds(filters: SearchFilters, now = new Date()) {
  const today = day(now);
  const shifted = (amount: number) =>
    day(new Date(now.getFullYear(), now.getMonth(), now.getDate() + amount));
  if (filters.date === "today") return [today, today];
  if (filters.date === "past7") return [shifted(-6), today];
  if (filters.date === "next7") return [today, shifted(6)];
  if (filters.date === "custom") return [filters.from, filters.to];
  return ["", ""];
}
function inDate(value: string | null | undefined, bounds: string[]) {
  if (!value) return false;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return false;
  const key = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : day(parsed);
  return (!bounds[0] || key >= bounds[0]) && (!bounds[1] || key <= bounds[1]);
}
export function matchesDateRanges(
  sourceDates: (string | null | undefined)[][],
  inner: string[],
  outer: string[],
) {
  const hasInner = inner.some(Boolean);
  const hasOuter = outer.some(Boolean);
  const anchors = sourceDates.map(
    (dates) => hasInner && dates.some((value) => inDate(value, inner)),
  );
  return (
    (!hasInner || anchors.some(Boolean)) &&
    (!hasOuter ||
      sourceDates.every(
        (dates, index) =>
          anchors[index] || dates.some((value) => inDate(value, outer)),
      ))
  );
}
export function folderOptions(files: FilePreview[]) {
  const folders = new Set<string>();
  for (const file of files) {
    let folder = (file.folder ?? "").replace(/\\/g, "/").replace(/\/$/, "");
    while (folder && folder !== "/" && !/^[a-z]:$/i.test(folder)) {
      folders.add(folder);
      const separator = folder.lastIndexOf("/");
      folder = separator < 0 ? "" : folder.slice(0, separator);
    }
  }
  return [...folders].sort((a, b) => a.localeCompare(b));
}
export function sourcesFor(
  finding: Finding,
  files: FilePreview[],
): SourceFile[] {
  return (
    finding.sources?.length
      ? finding.sources
      : [{ fileId: finding.fileId, filename: finding.filename }]
  ).map((source) => ({
    ...files.find((file) => file.fileId === source.fileId),
    ...source,
  }));
}
function sourceDates(
  finding: Finding,
  source: SourceFile,
  field: SearchFilters["dateField"],
) {
  if (field === "modified") return [source.modifiedAt];
  if (finding.type === "calendar_event")
    return finding.start ? [finding.start.slice(0, 10)] : [];
  if (source.eventDates?.length)
    return source.eventDates.map((value) => value.slice(0, 10));
  return field === "scheduled" ? [] : [source.modifiedAt];
}
export function filterFiles(
  files: FilePreview[],
  filters: SearchFilters,
  now = new Date(),
) {
  const bounds = dateBounds(filters, now);
  return files
    .filter((file) => {
      const conditions: boolean[] = [];
      if (filters.query.trim())
        conditions.push(
          matchesText(
            `${file.filename} ${file.folder ?? ""} ${file.excerpt ?? ""} ${file.appId}`,
            filters.query,
          ),
        );
      if (filters.folder)
        conditions.push(inFolder(file.folder, filters.folder));
      if (filters.type)
        conditions.push(
          file.filename.toLowerCase().endsWith("." + filters.type),
        );
      if (filters.status) conditions.push(file.status === filters.status);
      if (bounds.some(Boolean))
        conditions.push(inDate(file.modifiedAt, bounds));
      return matchConditions(conditions, filters.match);
    })
    .sort((a, b) =>
      filters.sort === "name"
        ? a.filename.localeCompare(b.filename)
        : ((Date.parse(a.modifiedAt ?? "") || 0) -
            (Date.parse(b.modifiedAt ?? "") || 0)) *
          (filters.sort === "newest" ? -1 : 1),
    );
}
export function filterFindings(
  findings: Finding[],
  files: FilePreview[],
  filters: SearchFilters,
  now = new Date(),
) {
  const bounds = dateBounds(filters, now);
  const outer = dateBounds(
    {
      ...filters,
      date: filters.outerDate,
      from: filters.outerFrom,
      to: filters.outerTo,
    },
    now,
  );
  const dateValue = (finding: Finding) =>
    Math.max(
      0,
      ...sourcesFor(finding, files)
        .flatMap((source) => sourceDates(finding, source, filters.dateField))
        .map((value) => Date.parse(value ?? "") || 0),
    );
  const title = (finding: Finding) =>
    finding.type === "calendar_event"
      ? finding.title
      : finding.suggestedTitles[0];
  return findings
    .filter((finding) => {
      const sources = sourcesFor(finding, files);
      const conditions: boolean[] = [];
      const sourceMatches = (test: (source: SourceFile) => boolean) =>
        filters.includeRelated ? sources.some(test) : sources.every(test);
      const text =
        finding.type === "calendar_event"
          ? `${finding.title} ${finding.description} ${finding.location ?? ""} ${finding.participants.join(" ")}`
          : `${finding.body} ${finding.suggestedTitles.join(" ")} ${finding.suggestedTags.join(" ")}`;
      if (filters.query.trim())
        conditions.push(
          matchesText(
            text +
              " " +
              sources
                .map((source) => `${source.filename} ${source.folder ?? ""}`)
                .join(" "),
            filters.query,
          ),
        );
      if (filters.type) conditions.push(finding.type === filters.type);
      if (filters.folder)
        conditions.push(
          sourceMatches((source) => inFolder(source.folder, filters.folder)),
        );
      if (filters.tag)
        conditions.push(
          finding.type === "organised_note" &&
            finding.suggestedTags.includes(filters.tag),
        );
      if (filters.fileIds.length) {
        const contains = (id: string) =>
          sources.some((source) => source.fileId === id);
        conditions.push(
          filters.sourceMatch === "all"
            ? filters.fileIds.every(contains)
            : filters.fileIds.some(contains),
        );
      }
      if (bounds.some(Boolean) || outer.some(Boolean))
        conditions.push(
          matchesDateRanges(
            sources.map((source) =>
              sourceDates(finding, source, filters.dateField),
            ),
            bounds,
            outer,
          ),
        );
      return matchConditions(conditions, filters.match);
    })
    .sort((a, b) =>
      filters.sort === "name"
        ? title(a).localeCompare(title(b))
        : (dateValue(a) - dateValue(b)) * (filters.sort === "newest" ? -1 : 1),
    );
}
