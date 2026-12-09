import { useEffect, useRef, useState } from "react";
import { Link, Route, Routes, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Loader2, Square } from "lucide-react";
import { api, type CollationEntry, type Decision } from "../api";
import { Typography } from "../components/ui/typography";
import { Button } from "../components/ui/button";
import CollationQuestion from "./collation/question-page";
import CollationHistoryPage from "./collation/history-page";
import CollationFilesPage from "./collation/files-page";
import CollationReviewPage from "./collation/review-page";
import CollationSourceViewer from "../components/collation/source-viewer";
import { downloadCalendar, downloadNote } from "../workspace";

export default function CollateFindings({
  active,
  needsReview,
  canCollate,
  connecting,
}: {
  active: boolean;
  needsReview: boolean;
  canCollate: boolean;
  connecting: boolean;
}) {
  const blockedReason = needsReview
    ? "Finish reviewing your scan and file choices first."
    : active
      ? "A scan is already in progress."
      : connecting
        ? "Connecting to the local backend�"
        : "Collation is currently unavailable.";
  return (
    <Routes>
      <Route
        index
        element={
          <CollationQuestion
            canCollate={canCollate}
            blockedReason={blockedReason}
          />
        }
      />
      <Route path="history" element={<CollationHistoryPage />} />
      <Route
        path=":searchId/:stage"
        element={
          <CollationSession
            canCollate={canCollate}
            blockedReason={blockedReason}
          />
        }
      />
    </Routes>
  );
}

function CollationSession({
  canCollate,
  blockedReason,
}: {
  canCollate: boolean;
  blockedReason: string;
}) {
  const { searchId = "", stage } = useParams();
  const navigate = useNavigate();
  const [entry, setEntry] = useState<CollationEntry | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [decision, setDecision] = useState<Decision>("pending");
  const [viewing, setViewing] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    setEntry(null);
    setError("");
    setDecision("pending");
    const abort = new AbortController();
    api
      .collation(searchId, abort.signal)
      .then((value) => {
        if (!abort.signal.aborted) setEntry(value);
      })
      .catch((reason) => {
        if (!abort.signal.aborted) setError(reason.message);
      });
    return () => {
      abort.abort();
      controller.current?.abort();
    };
  }, [searchId]);
  useEffect(() => {
    if (entry?.stage !== "processing") return;
    const abort = new AbortController();
    let timer: number;
    async function poll() {
      try {
        const value = await api.collation(searchId, abort.signal);
        if (abort.signal.aborted) return;
        setEntry(value);
        if (value.stage !== "processing")
          navigate(`/collate-findings/${searchId}/${value.stage}`, {
            replace: true,
          });
        else timer = window.setTimeout(poll, 700);
      } catch (reason) {
        if (!abort.signal.aborted) {
          setError(
            reason instanceof Error
              ? reason.message
              : "Could not check this collation.",
          );
          timer = window.setTimeout(poll, 1500);
        }
      }
    }
    timer = window.setTimeout(poll, 500);
    return () => {
      abort.abort();
      window.clearTimeout(timer);
    };
  }, [entry?.stage, navigate, searchId]);
  async function rejectFile(id: string) {
    if (!entry || busy) return;
    setBusy(true);
    setError("");
    try {
      setEntry(
        await api.selectCollationSources(
          searchId,
          entry.selectedIds.filter((key) => key !== id),
        ),
      );
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not change file choices.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function undo() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      setEntry(await api.undoCollationSource(searchId));
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not undo that choice.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function submit() {
    if (!entry || !entry.selectedIds.length || busy || !canCollate) return;
    setBusy(true);
    setError("");
    const abort = new AbortController();
    controller.current = abort;
    try {
      const value = await api.selectCollationSources(
        searchId,
        entry.selectedIds,
      );
      setEntry({ ...value, stage: "processing" });
      navigate(`/collate-findings/${searchId}/processing`);
      await api.answerCollation(searchId, entry.selectedIds, abort.signal);
      if (!abort.signal.aborted) {
        setEntry(await api.collation(searchId));
        navigate(`/collate-findings/${searchId}/review`, { replace: true });
      }
    } catch (reason) {
      if (!abort.signal.aborted) {
        setError(
          reason instanceof Error
            ? reason.message
            : "Could not generate this finding.",
        );
        try {
          setEntry(await api.collation(searchId));
        } catch {}
        navigate(`/collate-findings/${searchId}/files`, { replace: true });
      }
    } finally {
      if (controller.current === abort) {
        controller.current = null;
        setBusy(false);
      }
    }
  }
  async function stop() {
    controller.current?.abort();
    controller.current = null;
    setBusy(true);
    try {
      await api.cancelCollation(searchId);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not stop processing.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function decide(value: "confirmed" | "rejected") {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await api.decideCollation(searchId, value);
      setDecision(result.decision);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not save this decision.",
      );
    } finally {
      setBusy(false);
    }
  }
  function exportFinding() {
    if (!entry?.finding) return;
    try {
      const finding = entry.finding;
      if (finding.type === "calendar_event") {
        if (finding.start || entry.sourceCreatedAt)
          downloadCalendar(finding, entry.sourceCreatedAt || undefined);
        else
          downloadNote(
            {
              ...finding,
              type: "organised_note",
              body: finding.description,
              suggestedTitles: [finding.title],
              suggestedTags: [],
            },
            finding.title,
          );
      } else downloadNote(finding, finding.suggestedTitles[0]);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not export this finding.",
      );
    }
  }
  if (!entry)
    return (
      <main id="page-content" tabIndex={-1} className="collation-flow-main">
        <Typography variant="h5" role={error ? "alert" : "status"}>
          {error || "Opening collation�"}
        </Typography>
        <Button variant="ghost" asChild>
          <Link to="/collate-findings/history">
            <ArrowLeft aria-hidden="true" />
            Back to history
          </Link>
        </Button>
      </main>
    );
  let page;
  if (entry.stage === "processing")
    page = (
      <main
        id="page-content"
        tabIndex={-1}
        className="collation-flow-main collation-enter"
      >
        <section className="flex min-h-0 flex-1 shrink! flex-col items-center justify-center gap-5 overflow-auto text-center">
          <Loader2
            className="size-10 animate-spin text-secondary"
            aria-hidden="true"
          />
          <Typography variant="h2">Bringing your files together</Typography>
          <Typography variant="h5" className="max-w-2xl">
            {entry.question}
          </Typography>
          {error && (
            <Typography variant="h5" role="alert">
              {error}
            </Typography>
          )}
        </section>
        <footer className="flex shrink-0 items-center justify-between">
          <Button variant="ghost" asChild>
            <Link to="/collate-findings">
              <ArrowLeft aria-hidden="true" />
              Back
            </Link>
          </Button>
          <Button
            variant="ghost"
            disabled={busy && !controller.current}
            onClick={() => void stop()}
          >
            <Square size={18} aria-hidden="true" />
            Stop
          </Button>
        </footer>
      </main>
    );
  else if (stage === "review" && entry.stage === "review")
    page = (
      <CollationReviewPage
        entry={entry}
        busy={busy}
        error={error}
        decision={decision}
        onDecide={(value) => void decide(value)}
        onExport={exportFinding}
        onView={() => setViewing(entry.selectedIds[0] || null)}
      />
    );
  else
    page = (
      <CollationFilesPage
        entry={entry}
        busy={busy}
        canSubmit={canCollate}
        error={error || (!canCollate ? blockedReason : "")}
        onReject={(id) => void rejectFile(id)}
        onUndo={() => void undo()}
        onSubmit={() => void submit()}
        onView={(source) => setViewing(source.sourceId)}
      />
    );
  return (
    <>
      {page}
      <CollationSourceViewer
        entry={{
          ...entry,
          sources: entry.sources.filter((source) =>
            entry.selectedIds.includes(source.sourceId),
          ),
        }}
        sourceId={viewing}
        onClose={() => setViewing(null)}
      />
    </>
  );
}
