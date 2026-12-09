import { useEffect, useState } from "react";
import { ArrowLeft, ChevronRight, History, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { api, type PendingCollation } from "../../api";
import { Typography } from "../../components/ui/typography";
import { Button } from "../../components/ui/button";

export default function CollationHistoryPage() {
  const [entries, setEntries] = useState<PendingCollation[] | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    api
      .pendingCollations(abort.signal)
      .then((value) => setEntries(value.collations))
      .catch((reason) => {
        if (!abort.signal.aborted) setError(reason.message);
      });
    return () => abort.abort();
  }, []);
  async function remove(id: string) {
    if (deleting) return;
    setDeleting(id);
    setError("");
    try {
      await api.deletePendingCollation(id);
      setEntries(
        (previous) => previous?.filter((entry) => entry.searchId !== id) || [],
      );
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not delete this pending collation.",
      );
    } finally {
      setDeleting(null);
    }
  }
  return (
    <main
      id="page-content"
      tabIndex={-1}
      className="collation-flow-main collation-enter"
    >
      <header className="max-h-[22dvh] shrink-0 overflow-y-auto">
        <Typography variant="h1">Pending collations</Typography>
        <Typography variant="h5" muted>
          Unfinished collations are kept for three days.
        </Typography>
      </header>
      {error && (
        <Typography variant="h5" role="alert">
          {error}
        </Typography>
      )}
      <section
        aria-label="Pending collations"
        className="min-h-0 w-full max-w-full flex-initial shrink! overflow-y-auto overscroll-contain rounded-xl border border-accent-200 bg-background"
      >
        {entries === null && !error ? (
          <Typography variant="h5" className="p-5">
            Loading history…
          </Typography>
        ) : !entries?.length ? (
          <div className="flex flex-col items-center gap-3 p-8">
            <History aria-hidden="true" />
            <Typography variant="h5">No pending collations.</Typography>
          </div>
        ) : (
          <Typography
            variant="ul"
            className="m-0! list-none p-0! [&>li]:m-0! w-full"
          >
            {entries.map((entry) => (
              <Typography variant="p" asChild key={entry.searchId}>
                <li className="flex items-center border-b border-accent-200 last:border-0 w-full">
                  <Link
                    className="flex min-w-0 flex-1 items-center justify-between gap-4 p-4 hover:bg-background-hover"
                    to={`/collate-findings/${entry.searchId}/${entry.stage}`}
                  >
                    <div className="min-w-0">
                      <Typography variant="h4" className="break-words">
                        {entry.question}
                      </Typography>
                      <Typography variant="h5" muted>
                        {entry.stage === "review"
                          ? "Ready to review"
                          : entry.stage === "processing"
                            ? "Processing"
                            : "Choose files"}{" "}
                        ·{" "}
                        {new Date(entry.createdAt).toLocaleDateString("en-GB")}
                      </Typography>
                    </div>
                    <ChevronRight className="shrink-0" aria-hidden="true" />
                  </Link>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="mr-3 shrink-0"
                    disabled={!!deleting}
                    aria-label={`Delete ${entry.question}`}
                    title="Delete pending collation"
                    onClick={() => void remove(entry.searchId)}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </li>
              </Typography>
            ))}
          </Typography>
        )}
      </section>
      <footer className="mt-auto shrink-0">
        <Button variant="ghost" asChild>
          <Link to="/collate-findings">
            <ArrowLeft aria-hidden="true" />
            Back
          </Link>
        </Button>
      </footer>
    </main>
  );
}
