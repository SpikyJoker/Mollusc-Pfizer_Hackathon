import { ArrowLeft, Check, Download, FileText, X } from "lucide-react";
import { Link } from "react-router-dom";
import type { CollationEntry, Decision } from "../../api";
import { Typography } from "../../components/ui/typography";
import { Button } from "../../components/ui/button";
import FindingContent from "../../components/finding-content";
import CalendarTimeTag from "../../components/calendar-time-tag";
import { calendarTitle } from "../../workspace";

export default function CollationReviewPage({
  entry,
  busy,
  error,
  decision,
  onDecide,
  onExport,
  onView,
}: {
  entry: CollationEntry;
  busy: boolean;
  error: string;
  decision: Decision;
  onDecide: (decision: "confirmed" | "rejected") => void;
  onExport: () => void;
  onView: () => void;
}) {
  const finding = entry.finding;
  const title = finding
    ? finding.type === "calendar_event"
      ? calendarTitle(finding.title)
      : finding.suggestedTitles[0]
    : "No supported finding";
  return (
    <main
      id="page-content"
      tabIndex={-1}
      className="collation-flow-main collation-review-main collation-enter"
    >
      <nav
        className="flex shrink-0 items-center justify-between gap-3"
        aria-label="Collation review navigation"
      >
        <Button variant="ghost" asChild>
          <Link
            to={
              decision === "pending"
                ? `/collate-findings/${entry.searchId}/files`
                : "/collate-findings"
            }
            aria-label={decision === "pending" ? "Back to files" : "Back"}
          >
            <ArrowLeft aria-hidden="true" />
            Back
          </Link>
        </Button>
        <Button variant="ghost" onClick={onExport} disabled={busy || !finding}>
          <Download aria-hidden="true" />
          Export
        </Button>
      </nav>
      {error && (
        <Typography variant="h5" role="alert">
          {error}
        </Typography>
      )}
      <article
        aria-label="Collated finding"
        className="flex min-h-0 flex-1 shrink! flex-col gap-4 overflow-hidden rounded-xl border border-accent-200 bg-background p-4 sm:p-6"
      >
        <header className="flex max-h-[25dvh] shrink-0 flex-wrap items-start justify-between gap-3 overflow-y-auto">
          <Typography variant="h2" className="min-w-0 flex-1 break-words">
            {title}
          </Typography>
          <div className="flex max-w-full items-start gap-2">
            {finding?.type === "calendar_event" && (
              <CalendarTimeTag event={finding} />
            )}
          </div>
        </header>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain">
          {finding ? (
            <FindingContent finding={finding} showParticipants={false} />
          ) : (
            <Typography variant="h5">
              I couldn't find that information in the selected files.
            </Typography>
          )}
        </div>
        <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-accent-200 pt-3">
          {decision === "pending" ? (
            <>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => onDecide("rejected")}
              >
                <X aria-hidden="true" />
                Reject
              </Button>
              {decision === "pending" && !!entry.selectedIds.length && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-12"
                  aria-label="View supporting files"
                  title="View supporting files"
                  onClick={onView}
                >
                  <FileText className="size-7" aria-hidden="true" />
                </Button>
              )}
              <Button
                disabled={busy || !finding}
                onClick={() => onDecide("confirmed")}
              >
                <Check aria-hidden="true" />
                Accept
              </Button>
            </>
          ) : (
            <Typography variant="h5" role="status">
              {decision === "confirmed"
                ? "Accepted and saved to your findings."
                : "Rejected."}
            </Typography>
          )}
        </footer>
      </article>
    </main>
  );
}
