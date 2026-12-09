import { ArrowLeft, ArrowRight, FileText, Undo2 } from "lucide-react";
import { Link } from "react-router-dom";
import type { CollationEntry, CollationSource } from "../../api";
import { Typography } from "../../components/ui/typography";
import { Button } from "../../components/ui/button";

export default function CollationFilesPage({
  entry,
  busy,
  canSubmit,
  error,
  onReject,
  onUndo,
  onSubmit,
  onView,
}: {
  entry: CollationEntry;
  busy: boolean;
  canSubmit: boolean;
  error: string;
  onReject: (id: string) => void;
  onUndo: () => void;
  onSubmit: () => void;
  onView: (source: CollationSource) => void;
}) {
  const files = entry.sources.filter((source) =>
    entry.selectedIds.includes(source.sourceId),
  );
  return (
    <main
      id="page-content"
      tabIndex={-1}
      className="collation-flow-main collation-enter"
    >
      <header className="max-h-[20dvh] shrink-0 overflow-y-auto">
        <Typography variant="h5" muted>
          Click to remove a file from the search. When done press submit.
        </Typography>
      </header>
      {error && (
        <Typography variant="h5" role="alert">
          {error}
        </Typography>
      )}
      <section
        aria-label="Collation files"
        tabIndex={0}
        className="min-h-0 flex-1 shrink! overflow-y-auto overscroll-contain"
      >
        {!files.length ? (
          <Typography variant="h5" className="p-4">
            {entry.sources.length
              ? "No files selected. Use Undo to restore a file."
              : "No relevant files found. Try a more specific question."}
          </Typography>
        ) : (
          <Typography
            variant="ul"
            className="m-0! grid list-none gap-3 p-0! md:grid-cols-2 [&>li]:m-0!"
          >
            {files.map((source) => (
              <Typography variant="p" asChild key={source.sourceId}>
                <li className="relative min-w-0 rounded-xl border border-accent-200 bg-background transition-colors hover:bg-background-hover">
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`Reject ${source.filename}`}
                    className="block w-full rounded-xl p-4 pr-16 text-left disabled:opacity-60"
                    onClick={() => onReject(source.sourceId)}
                  >
                    <Typography variant="h4" asChild>
                      <span className="block break-words">{source.title}</span>
                    </Typography>
                    <Typography variant="h5" muted asChild>
                      <span className="mt-2 block">
                        {source.kind === "context"
                          ? "Archived context"
                          : "Saved finding"}
                      </span>
                    </Typography>
                    {source.filename !== source.title && (
                      <Typography variant="h5" muted asChild>
                        <span className="mt-2 block break-words">
                          {source.filename}
                        </span>
                      </Typography>
                    )}
                    <Typography variant="h5" asChild>
                      <span className="mt-3 block whitespace-pre-wrap break-words">
                        {source.excerpt}
                      </span>
                    </Typography>
                  </button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute right-2 top-2"
                    aria-label={`Read ${source.filename}`}
                    title="Read file text"
                    onClick={() => onView(source)}
                  >
                    <FileText aria-hidden="true" />
                  </Button>
                </li>
              </Typography>
            ))}
          </Typography>
        )}
      </section>
      <footer className="flex shrink-0 items-center justify-between gap-3">
        <Button variant="ghost" asChild>
          <Link to="/collate-findings">
            <ArrowLeft aria-hidden="true" />
            <Typography variant="h5" asChild>
              <span className="hidden sm:inline">Back</span>
            </Typography>
          </Link>
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Undo file removal"
          title="Undo file removal"
          disabled={busy || !entry.canUndo}
          onClick={onUndo}
        >
          <Undo2 aria-hidden="true" />
        </Button>
        <Button
          disabled={busy || !canSubmit || !files.length}
          onClick={onSubmit}
        >
          Submit
          <ArrowRight size={18} aria-hidden="true" />
        </Button>
      </footer>
    </main>
  );
}
