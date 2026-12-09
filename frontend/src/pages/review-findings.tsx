import { ArrowLeft, ArrowRight, Check, Undo2 } from "lucide-react";
import { Typography } from "@/components/ui/typography";
import { useEffect, useRef, useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { api, type Decision, type Finding, type ScanProgress } from "../api";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import FindingContent from "../components/finding-content";
import SourceTextDialog from "../components/source-text-dialog";
import CalendarTimeTag from "../components/calendar-time-tag";
import { calendarTitle, downloadCalendar, downloadNote } from "../workspace";
import { filterFindings, initialFilters, sourcesFor } from "../search";
import FindingExport from "../components/finding-export";
import SearchFiltersPanel from "../components/search-filters";

const states: Decision[] = ["pending", "confirmed", "rejected"];
const labels: Record<Decision, string> = {
  pending: "Not decided",
  confirmed: "Confirmed",
  rejected: "Rejected",
};
const titleFor = (finding: Finding) =>
  finding.type === "calendar_event"
    ? calendarTitle(finding.title)
    : finding.suggestedTitles[0];
const decisionsFor = (findings: Finding[]) =>
  Object.fromEntries(
    findings.map((finding) => [
      finding.findingId,
      finding.decision ?? "pending",
    ]),
  ) as Record<string, Decision>;

export default function ReviewFindings({
  findings,
  progress,
  destination,
  onDecisions,
  onComplete,
}: {
  findings: Finding[];
  progress: ScanProgress;
  destination: string;
  onDecisions: (decisions: Record<string, Decision>) => void;
  onComplete: () => void;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const table = location.pathname === "/review/all";
  const exporting = location.pathname === "/review/confirmed";
  const confirmed = findings.filter(
    (finding) => finding.decision === "confirmed",
  );
  const [draft, setDraft] = useState(() => decisionsFor(findings));
  const [snapshot, setSnapshot] = useState(() => decisionsFor(findings));
  const [filters, setFilters] = useState({ ...initialFilters });
  const [appliedFilters, setAppliedFilters] = useState({ ...initialFilters });
  const [statuses, setStatuses] = useState<Decision[]>([...states]);
  const [appliedStatuses, setAppliedStatuses] = useState<Decision[]>([
    ...states,
  ]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const wasTable = useRef(false);
  const pending = findings.filter(
    (finding) => (finding.decision ?? "pending") === "pending",
  );
  const requested = pending.find(
    (finding) => finding.findingId === params.get("finding"),
  );
  const current = requested ?? pending[0];
  const remaining = pending.length;
  const visible = filterFindings(
    findings,
    progress.files,
    appliedFilters,
  ).filter((finding) =>
    appliedStatuses.includes(snapshot[finding.findingId] ?? "pending"),
  );
  const hasChanges =
    findings.some(
      (finding) => draft[finding.findingId] !== snapshot[finding.findingId],
    ) ||
    states.some(
      (state) => statuses.includes(state) !== appliedStatuses.includes(state),
    ) ||
    JSON.stringify({ ...filters, fileIds: [...filters.fileIds].sort() }) !==
      JSON.stringify({
        ...appliedFilters,
        fileIds: [...appliedFilters.fileIds].sort(),
      });

  useEffect(() => {
    if (!table && !exporting && !current)
      navigate("/review/all", { replace: true });
  }, [current, table, exporting, navigate]);
  // Entering the table starts a fresh editing session from saved decisions.
  useEffect(() => {
    if (table && !wasTable.current) {
      setDraft(decisionsFor(findings));
      setSnapshot(decisionsFor(findings));
    }
    wasTable.current = table;
  }, [table, findings]);

  function undoChanges() {
    if (busy) return;
    setDraft({ ...snapshot });
    setStatuses([...appliedStatuses]);
    setFilters({ ...appliedFilters, fileIds: [...appliedFilters.fileIds] });
    setError("");
    setMessage("");
  }

  async function decide(decision: Decision) {
    if (!current || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await api.decide(progress.scanId, {
        [current.findingId]: decision,
      });
      onDecisions(result.decisions);
      setDraft({ ...result.decisions });
      setSnapshot({ ...result.decisions });
      navigate(
        findings.some(
          (finding) =>
            (result.decisions[finding.findingId] ??
              finding.decision ??
              "pending") === "pending",
        )
          ? "/review"
          : "/review/all",
      );
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not save your decision.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function exportFinding(finding: Finding) {
    setError("");
    try {
      if (finding.type === "organised_note") {
        downloadNote(finding, titleFor(finding));
      } else {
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
      }
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not export this finding.",
      );
    }
  }

  const canFinish = findings.every(
    (finding) =>
      draft[finding.findingId] && draft[finding.findingId] !== "pending",
  );
  async function apply(finish = false) {
    if (finish && !canFinish) return;
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await api.decide(progress.scanId, draft);
      onDecisions(result.decisions);
      setDraft({ ...result.decisions });
      setSnapshot({ ...result.decisions });
      setAppliedStatuses([...statuses]);
      setAppliedFilters({ ...filters, fileIds: [...filters.fileIds] });
      setMessage("");
      if (finish) {
        onComplete();
      }
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not apply your changes.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main
      id="page-content"
      tabIndex={-1}
      className="review-main flex min-h-0 w-full flex-1 flex-col gap-3 overflow-hidden px-3 py-3 sm:px-5 sm:py-4"
    >
      <Typography variant="h1" className="sr-only">
        {exporting
          ? "Confirmed findings"
          : table
            ? "All findings"
            : "Review your findings"}
      </Typography>
      {!table && (
        <nav
          className="review-toolbar flex max-h-[22dvh] w-full shrink-0 flex-wrap items-center justify-between gap-3 overflow-y-auto"
          aria-label="Review navigation"
        >
          <>
            <Button variant="ghost" asChild>
              <Link
                to={progress.mode === "collate" ? "/collate-findings" : "/"}
                aria-label={
                  progress.mode === "collate"
                    ? "Back to Collate findings"
                    : "Dashboard"
                }
              >
                {progress.mode === "collate"
                  ? "Back to Collate findings"
                  : "Dashboard"}
              </Link>
            </Button>
            <Button variant="ghost" asChild>
              <Link to="/scan-files" aria-label="Browse files found">
                Files found
              </Link>
            </Button>
            {(!table || remaining > 0) && (
              <Button variant="outline" asChild>
                <Link to={table ? "/review" : "/review/all"}>
                  {table ? "Review undecided findings" : "Findings overview"}
                </Link>
              </Button>
            )}
          </>{" "}
        </nav>
      )}
      {error && (
        <Typography
          variant="h5"
          role="alert"
          className="max-h-[12dvh] shrink-0 overflow-y-auto"
        >
          {error}
        </Typography>
      )}
      {table ? (
        <>
          <fieldset
            disabled={busy}
            className="max-h-[16dvh] min-w-0 w-full shrink-0 overflow-y-auto"
          >
            <Typography variant="h4" asChild>
              <legend className="sr-only">Show findings</legend>
            </Typography>
            <div className="flex w-full flex-wrap items-start justify-center gap-6 pb-1">
              {states.map((state) => (
                <Button
                  key={state}
                  type="button"
                  variant="ghost"
                  aria-pressed={statuses.includes(state)}
                  className="rounded-none border-b-2 border-transparent bg-none px-1 text-foreground transition-colors hover:bg-none hover:text-foreground aria-pressed:translate-y-1 aria-pressed:border-secondary aria-pressed:text-secondary aria-pressed:hover:text-secondary"
                  onClick={() => {
                    setStatuses((previous) =>
                      previous.includes(state)
                        ? previous.filter((value) => value !== state)
                        : [...previous, state],
                    );
                    setMessage("");
                  }}
                >
                  {labels[state]}
                </Button>
              ))}
            </div>
          </fieldset>
          <details className="max-h-[30dvh] shrink-0 overflow-y-auto rounded-xl border border-accent-200 p-3">
            <Typography variant="h4" asChild>
              <summary className="cursor-pointer">
                Search and source filters
                {JSON.stringify(appliedFilters) !==
                JSON.stringify(initialFilters)
                  ? " — filters applied"
                  : ""}
              </summary>
            </Typography>
            <fieldset disabled={busy} className="mt-3 min-w-0">
              <SearchFiltersPanel
                findings
                filters={filters}
                onChange={setFilters}
                files={progress.files}
              />
            </fieldset>
          </details>
          <div
            role="region"
            aria-label="Findings list"
            tabIndex={0}
            className="min-h-0 flex-1 overflow-auto overscroll-contain focus-visible:outline-2 focus-visible:outline-primary-1"
          >
            <table
              className="w-full table-fixed border-collapse"
              aria-label="Finding decisions"
            >
              <tbody>
                {visible.map((finding) => (
                  <tr
                    key={finding.findingId}
                    className="border-b border-accent-200 align-middle"
                  >
                    <Typography variant="p" asChild>
                      <td className="break-words p-3 text-left">
                        <button
                          type="button"
                          className="cursor-pointer text-left text-primary-1 underline underline-offset-2"
                          aria-label={`Export ${titleFor(finding)}`}
                          onClick={() => void exportFinding(finding)}
                        >
                          {titleFor(finding)}
                        </button>
                      </td>
                    </Typography>
                    <Typography variant="p" asChild>
                      <td className="p-2 text-right">
                        <div
                          role="group"
                          aria-label={`Decision for ${titleFor(finding)}`}
                          className="ml-auto flex w-full max-w-full overflow-hidden rounded-lg border border-accent-300"
                        >
                          {states.map((state) => (
                            <button
                              key={state}
                              type="button"
                              aria-pressed={
                                (draft[finding.findingId] ?? "pending") ===
                                state
                              }
                              disabled={busy}
                              className={`min-w-0 flex-1 break-words px-0.5 py-3 text-[11px] font-medium leading-tight transition-colors sm:px-3 sm:text-sm ${draft[finding.findingId] === state ? "bg-primary-1 text-white" : "bg-background hover:bg-accent-100"}`}
                              onClick={() => {
                                setDraft((previous) => ({
                                  ...previous,
                                  [finding.findingId]: state,
                                }));
                                setMessage("");
                              }}
                            >
                              {labels[state]}
                            </button>
                          ))}
                        </div>
                      </td>
                    </Typography>
                  </tr>
                ))}
              </tbody>
            </table>
            {!visible.length && (
              <Typography variant="h5">
                No findings match the applied filters. Select the statuses you
                want to see or clear the search and source filters, then press
                Apply.
              </Typography>
            )}
          </div>
          <footer className="flex max-h-[22dvh] shrink-0 flex-wrap items-center justify-end gap-3 overflow-y-auto border-t border-accent-200 bg-background py-2">
            <Button
              variant="ghost"
              className="mr-auto"
              disabled={!remaining || busy}
              onClick={() => navigate("/review")}
              aria-label="Back to review"
              title="Back to review"
            >
              <ArrowLeft className="sm:hidden" aria-hidden="true" />
              <Typography
                variant="p"
                asChild
                className="[&:not(:first-child)]:mt-0"
              >
                <span className="hidden sm:inline">Back to review</span>
              </Typography>
            </Button>
            {hasChanges && (
              <Typography
                variant="h5"
                muted
                role="status"
                className="max-sm:order-first max-sm:w-full"
              >
                Press Apply to save your changes and update the list.
              </Typography>
            )}
            <Button
              variant="ghost"
              size="icon"
              aria-label="Undo changes"
              title="Undo changes"
              disabled={busy || !hasChanges}
              onClick={undoChanges}
            >
              <Undo2 aria-hidden="true" />
            </Button>
            <Button
              disabled={busy}
              aria-label={busy ? "Applying changes" : "Apply"}
              title="Apply"
              onClick={() => void apply()}
            >
              <Check className="sm:hidden" aria-hidden="true" />
              <Typography
                variant="p"
                asChild
                className="[&:not(:first-child)]:mt-0"
              >
                <span className="hidden sm:inline">
                  {busy ? "Applying�" : "Apply"}
                </span>
              </Typography>
            </Button>

            <Button
              aria-label="Done"
              title="Done"
              disabled={busy || !canFinish}
              variant="ghost"
              onClick={() => void apply(true)}
              className="sm:bg-primary!"
            >
              <ArrowRight className="sm:hidden" aria-hidden="true" />
              <Typography
                variant="p"
                asChild
                className="[&:not(:first-child)]:mt-0"
              >
                <span className="hidden sm:inline">Done</span>
              </Typography>
            </Button>
          </footer>
        </>
      ) : exporting ? (
        <section
          aria-label="Confirmed finding exports"
          tabIndex={0}
          className="min-h-0 flex-1 space-y-4 overflow-auto overscroll-contain"
        >
          {confirmed.map((finding) => (
            <FindingExport
              key={finding.findingId}
              finding={finding}
              progress={progress}
              destination={destination}
            />
          ))}
          {!confirmed.length && (
            <Typography variant="h5">
              No confirmed findings to export. Confirm findings in the review or
              apply your table decisions first.
            </Typography>
          )}
        </section>
      ) : (
        current && (
          <>
            <Card
              key={current.findingId}
              className="review-card flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-hidden break-words border-accent-200 p-4 sm:p-6"
              aria-label="Current finding"
            >
              <div
                role="region"
                aria-label="Finding title and timing"
                tabIndex={0}
                className="grid max-h-[min(20dvh,35%)] shrink-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-3 overflow-y-auto sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:gap-6"
              >
                <Typography variant="h2" className="min-w-0 sm:flex-1">
                  {titleFor(current)}
                </Typography>
                {current.type === "calendar_event" && (
                  <div className=" w-full col-start-1 sm:col-start-2 sm:row-start-1">
                    <CalendarTimeTag event={current} />
                  </div>
                )}
              </div>
              <div
                role="region"
                aria-label="Finding details"
                tabIndex={0}
                className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain pr-1 focus-visible:outline-2 focus-visible:outline-primary-1"
              >
                <FindingContent finding={current} />
              </div>
              <div className="flex shrink-0 justify-between gap-3 border-t border-accent-200 pt-3">
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => decide("rejected")}
                >
                  Reject
                </Button>
                <div className="col-start-2 row-start-1 sm:col-start-3">
                  <SourceTextDialog
                    scanId={progress.scanId}
                    files={sourcesFor(current, progress.files)}
                  />
                </div>
                <Button disabled={busy} onClick={() => decide("confirmed")}>
                  Confirm
                </Button>
              </div>
            </Card>
            {message && (
              <Typography variant="h5" role="status">
                {message}
              </Typography>
            )}
          </>
        )
      )}
    </main>
  );
}
