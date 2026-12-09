import { Typography } from "@/components/ui/typography";
import { useState } from "react";
import { api, type Finding, type ScanProgress } from "../api";
import { sourcesFor } from "../search";
import { calendarTitle, downloadCalendar, downloadNote } from "../workspace";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import CalendarTimeTag from "./calendar-time-tag";

export default function FindingExport({
  finding,
  progress,
  destination,
}: {
  finding: Finding;
  progress: ScanProgress;
  destination: string;
}) {
  const [title, setTitle] = useState(
    finding.type === "organised_note"
      ? finding.suggestedTitles[0]
      : calendarTitle(finding.title),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  async function calendar() {
    if (finding.type !== "calendar_event") return;
    setBusy(true);
    setError("");
    try {
      const unknown =
        !finding.start ||
        finding.dateSource === "source" ||
        finding.dateSource === "unknown";
      const source = sourcesFor(finding, progress.files)[0];
      const createdAt = unknown
        ? source?.createdAt ||
          (await api.createdAt(
            progress.scanId,
            source?.fileId ?? finding.fileId,
          ))
        : undefined;
      downloadCalendar(finding, createdAt);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not export this event.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card className="min-w-0 gap-4 border-accent-200 p-5 sm:p-6">
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:justify-between sm:gap-6">
        <Typography variant="h2" className="min-w-0 flex-1 break-words">
          {finding.type === "calendar_event"
            ? calendarTitle(finding.title)
            : finding.suggestedTitles[0]}
        </Typography>
        {finding.type === "calendar_event" && (
          <CalendarTimeTag event={finding} />
        )}
      </div>
      {finding.type === "organised_note" ? (
        <>
          <Typography variant="h4" asChild>
            <label className="block">
              Suggested title
              <select
                aria-label="Suggested title"
                className="mt-1 block w-full rounded border p-2"
                value={
                  finding.suggestedTitles.includes(title) ? title : "custom"
                }
                onChange={(event) =>
                  setTitle(
                    event.target.value === "custom" ? "" : event.target.value,
                  )
                }
              >
                {finding.suggestedTitles.map((value) => (
                  <option key={value}>{value}</option>
                ))}
                <option value="custom">Custom title</option>
              </select>
            </label>
          </Typography>
          <input
            aria-label="Custom title"
            className="w-full rounded border p-2"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
          <div className="flex flex-wrap gap-3">
            {destination && (
              <Button
                disabled={busy || !title.trim()}
                onClick={async () => {
                  setBusy(true);
                  setError("");
                  try {
                    const saved = await api.save(
                      progress.scanId,
                      finding.findingId,
                      title,
                    );
                    setMessage("Saved to " + saved.path);
                  } catch (reason) {
                    setError(
                      reason instanceof Error
                        ? reason.message
                        : "Could not save this note.",
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Save to folder
              </Button>
            )}
            <Button
              variant="outline"
              aria-label="Download organised note"
              disabled={!title.trim()}
              onClick={() => downloadNote(finding, title)}
            >
              Download note
            </Button>
          </div>
        </>
      ) : (
        <>
          {(!finding.start ||
            finding.dateSource === "unknown" ||
            finding.dateSource === "source") && (
            <Typography variant="h5" muted className="">
              Date unknown. Export will use midnight on the source file’s
              creation date as a labelled placeholder.
            </Typography>
          )}
          <Button
            variant="outline"
            aria-label="Download calendar event"
            disabled={busy}
            onClick={calendar}
          >
            {busy ? "Preparing export…" : "Download calendar event"}
          </Button>
        </>
      )}
      {error && (
        <Typography variant="h5" role="alert">
          {error}
        </Typography>
      )}
      {message && (
        <Typography variant="h5" role="status">
          {message}
        </Typography>
      )}
    </Card>
  );
}
