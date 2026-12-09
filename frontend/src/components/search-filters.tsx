import { Typography } from "@/components/ui/typography";
import { useId, useState } from "react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { folderOptions, initialFilters } from "../search";
import type { FilePreview, SearchFilters } from "../search";

const selectStyle =
  "h-10 w-full min-w-0 rounded-md border border-accent-300 bg-background px-2 text-sm";

export default function SearchFiltersPanel({
  filters,
  onChange,
  files,
  findings = false,
}: {
  filters: SearchFilters;
  onChange: (filters: SearchFilters) => void;
  files: FilePreview[];
  findings?: boolean;
}) {
  const id = useId();
  const [sourceQuery, setSourceQuery] = useState("");
  const activeOptions = [
    filters.folder,
    filters.type,
    filters.status,
    filters.date,
    filters.outerDate,
    filters.fileIds.length > 0,
  ].filter(Boolean).length;
  function update<Key extends keyof SearchFilters>(
    key: Key,
    value: SearchFilters[Key],
  ) {
    onChange({ ...filters, [key]: value });
  }
  const options = findings
    ? [
        ["calendar_event", "Calendar events"],
        ["organised_note", "Organised notes"],
      ]
    : [
        ["docx", "Word (.docx)"],
        ["txt", "Text (.txt)"],
        ["md", "Markdown (.md)"],
      ];
  return (
    <section
      aria-label={findings ? "Filter findings" : "Filter files"}
      className="space-y-4 rounded-xl border border-accent-200 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-64 space-y-1">
          <Typography variant="h4" asChild>
            <label htmlFor={id + "-search"} className="">
              {findings ? "Search findings" : "Search files"}
            </label>
          </Typography>
          <Input
            id={id + "-search"}
            type="search"
            value={filters.query}
            onChange={(event) => update("query", event.target.value)}
            placeholder={
              findings
                ? "Titles, content or source files"
                : "Filename, folder or text preview"
            }
          />
        </div>
        <Button
          variant="ghost"
          onClick={() => {
            onChange({ ...initialFilters });
            setSourceQuery("");
          }}
        >
          Clear filters
        </Button>
      </div>
      <details>
        <Typography variant="h4" asChild>
          <summary className="cursor-pointer">
            Filter options{activeOptions ? ` (${activeOptions} active)` : ""}
          </summary>
        </Typography>
        <div className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Typography variant="h4" asChild>
              <label className="min-w-0 space-y-1">
                Folder
                <select
                  className={selectStyle}
                  value={filters.folder}
                  aria-label="Folder"
                  onChange={(event) => update("folder", event.target.value)}
                >
                  <option value="">All folders</option>
                  {folderOptions(files).map((folder) => (
                    <option key={folder}>{folder}</option>
                  ))}
                </select>
              </label>
            </Typography>
            <Typography variant="h4" asChild>
              <label className="space-y-1">
                {findings ? "Finding type" : "File type"}
                <select
                  className={selectStyle}
                  value={filters.type}
                  aria-label={findings ? "Finding type" : "File type"}
                  onChange={(event) => update("type", event.target.value)}
                >
                  <option value="">All types</option>
                  {options.map(([value, label]) => (
                    <option value={value} key={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </Typography>
            <Typography variant="h4" asChild>
              <label className="space-y-1">
                {findings ? "Inner range" : "Modified date"}
                <select
                  className={selectStyle}
                  value={filters.date}
                  aria-label={findings ? "Inner range" : "Modified date"}
                  onChange={(event) => update("date", event.target.value)}
                >
                  <option value="">
                    {findings ? "No inner range" : "Any date"}
                  </option>
                  <option value="today">Today</option>
                  <option value="past7">Past 7 days</option>
                  <option value="next7">Next 7 days</option>
                  <option value="custom">Custom range</option>
                </select>
              </label>
            </Typography>
            <Typography variant="h4" asChild>
              <label className="space-y-1">
                Sort by
                <select
                  className={selectStyle}
                  value={filters.sort}
                  aria-label="Sort by"
                  onChange={(event) =>
                    update("sort", event.target.value as SearchFilters["sort"])
                  }
                >
                  <option value="name">Name</option>
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                </select>
              </label>
            </Typography>
          </div>
          {filters.date === "custom" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Typography variant="h4" asChild>
                <label className="min-w-0 space-y-1">
                  {findings ? "Inner from date" : "From date"}
                  <Input
                    type="date"
                    value={filters.from}
                    max={filters.to || undefined}
                    onChange={(event) => update("from", event.target.value)}
                  />
                </label>
              </Typography>
              <Typography variant="h4" asChild>
                <label className="min-w-0 space-y-1">
                  {findings ? "Inner to date" : "To date"}
                  <Input
                    type="date"
                    value={filters.to}
                    min={filters.from || undefined}
                    onChange={(event) => update("to", event.target.value)}
                  />
                </label>
              </Typography>
            </div>
          )}
          {findings && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Typography variant="h4" asChild>
                <label className="space-y-1">
                  Date field
                  <select
                    className={selectStyle}
                    value={filters.dateField}
                    aria-label="Date field"
                    onChange={(event) =>
                      update(
                        "dateField",
                        event.target.value as SearchFilters["dateField"],
                      )
                    }
                  >
                    <option value="relevant">
                      Event dates, otherwise source modified
                    </option>
                    <option value="modified">
                      Source-file modification dates
                    </option>
                    <option value="scheduled">
                      Scheduled event dates only
                    </option>
                  </select>
                </label>
              </Typography>
              <Typography variant="h4" asChild>
                <label className="space-y-1">
                  Outer range
                  <select
                    className={selectStyle}
                    value={filters.outerDate}
                    aria-label="Outer range"
                    onChange={(event) =>
                      update("outerDate", event.target.value)
                    }
                  >
                    <option value="">No outer range</option>
                    <option value="today">Today</option>
                    <option value="past7">Past 7 days</option>
                    <option value="next7">Next 7 days</option>
                    <option value="custom">Custom range</option>
                  </select>
                </label>
              </Typography>
            </div>
          )}
          {findings && filters.outerDate === "custom" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Typography variant="h4" asChild>
                <label className="min-w-0 space-y-1">
                  Outer from date
                  <Input
                    type="date"
                    value={filters.outerFrom}
                    max={filters.outerTo || undefined}
                    onChange={(event) =>
                      update("outerFrom", event.target.value)
                    }
                  />
                </label>
              </Typography>
              <Typography variant="h4" asChild>
                <label className="min-w-0 space-y-1">
                  Outer to date
                  <Input
                    type="date"
                    value={filters.outerTo}
                    min={filters.outerFrom || undefined}
                    onChange={(event) => update("outerTo", event.target.value)}
                  />
                </label>
              </Typography>
            </div>
          )}
          <div className="flex flex-wrap items-end gap-4">
            <Typography variant="h4" asChild>
              <label className="space-y-1">
                Match filters
                <select
                  className={selectStyle}
                  value={filters.match}
                  aria-label="Match filters"
                  onChange={(event) =>
                    update(
                      "match",
                      event.target.value as SearchFilters["match"],
                    )
                  }
                >
                  <option value="all">All filters (AND)</option>
                  <option value="any">At least one filter (OR)</option>
                </select>
              </label>
            </Typography>
            {!findings && (
              <Typography variant="h4" asChild>
                <label className="space-y-1">
                  Status
                  <select
                    className={selectStyle}
                    value={filters.status}
                    aria-label="Status"
                    onChange={(event) => update("status", event.target.value)}
                  >
                    <option value="">All statuses</option>
                    <option value="processed">Processed</option>
                    <option value="skipped">Skipped</option>
                    <option value="filtered">AI filtered</option>
                    <option value="found">Found</option>
                  </select>
                </label>
              </Typography>
            )}
          </div>
          {findings && (
            <>
              <details className="rounded-md border border-accent-200 p-3 text-sm">
                <Typography variant="h4" asChild>
                  <summary className="cursor-pointer">
                    Source files
                    {filters.fileIds.length
                      ? ` (${filters.fileIds.length} selected)`
                      : ""}
                  </summary>
                </Typography>
                <div className="mt-3 space-y-3">
                  <Input
                    type="search"
                    aria-label="Search source files"
                    value={sourceQuery}
                    onChange={(event) => setSourceQuery(event.target.value)}
                    placeholder="Find a source file"
                  />
                  <div className="max-h-48 space-y-2 overflow-y-auto">
                    {files
                      .filter((file) =>
                        `${file.filename} ${file.folder ?? ""}`
                          .toLowerCase()
                          .includes(sourceQuery.toLowerCase()),
                      )
                      .map((file) => (
                        <Typography variant="h4" asChild>
                          <label
                            key={file.fileId}
                            className="flex items-start gap-2 break-words"
                          >
                            <input
                              type="checkbox"
                              className="mt-1 accent-primary-1"
                              checked={filters.fileIds.includes(file.fileId)}
                              onChange={(event) =>
                                update(
                                  "fileIds",
                                  event.target.checked
                                    ? [...filters.fileIds, file.fileId]
                                    : filters.fileIds.filter(
                                        (id) => id !== file.fileId,
                                      ),
                                )
                              }
                            />
                            <Typography variant="h4" asChild>
                              <span className="min-w-0">
                                {file.filename}
                                {file.folder && (
                                  <Typography
                                    variant="h4"
                                    className="block break-all"
                                  >
                                    {file.folder}
                                  </Typography>
                                )}
                              </span>
                            </Typography>
                          </label>
                        </Typography>
                      ))}
                  </div>
                  <Typography variant="h4" asChild>
                    <label className="block space-y-1">
                      Match selected source files
                      <select
                        className={selectStyle}
                        value={filters.sourceMatch}
                        aria-label="Match selected source files"
                        onChange={(event) =>
                          update(
                            "sourceMatch",
                            event.target.value as SearchFilters["sourceMatch"],
                          )
                        }
                      >
                        <option value="any">At least one selected file</option>
                        <option value="all">All selected files</option>
                      </select>
                    </label>
                  </Typography>
                </div>
              </details>
              {filters.folder && (
                <Typography variant="h4" asChild>
                  <label className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      className="mt-1 accent-primary-1"
                      checked={filters.includeRelated}
                      onChange={(event) =>
                        update("includeRelated", event.target.checked)
                      }
                    />
                    <Typography variant="h4" asChild>
                      <span>
                        Include other contributing files outside the selected
                        folder
                        <Typography variant="h4" className="mt-1 block">
                          Turn off to require every source file to match the
                          folder. All source links remain visible.
                        </Typography>
                      </span>
                    </Typography>
                  </label>
                </Typography>
              )}
              <Typography variant="h5" className="">
                At least one contributing source must be in the inner range.
                Every other source must be in the outer range. Either range can
                be left unset. All contributing sources remain visible.
              </Typography>
              <Typography variant="h5" className="">
                Search covers this scan. Include older files in scan settings
                when you need earlier context.
              </Typography>
            </>
          )}
        </div>
      </details>
    </section>
  );
}
