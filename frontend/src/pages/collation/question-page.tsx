import { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronUp, History, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api";
import { Typography } from "../../components/ui/typography";
import { Button } from "../../components/ui/button";

export default function CollationQuestion({
  canCollate,
  blockedReason,
}: {
  canCollate: boolean;
  blockedReason: string;
}) {
  const navigate = useNavigate();
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [leaving, setLeaving] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const request = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      request.current?.abort();
    },
    [],
  );
  async function search() {
    if (!canCollate || busy || question.trim().length < 3) return;
    setBusy(true);
    setError("");
    try {
      const abort = new AbortController();
      request.current = abort;
      const result = await api.searchCollation(question.trim(), abort.signal);
      if (abort.signal.aborted) return;
      navigate(`/collate-findings/${result.searchId}/files`);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not find relevant files.",
      );
      setBusy(false);
    }
  }
  function history() {
    if (leaving) return;
    setLeaving(true);
    timer.current = window.setTimeout(
      () => navigate("/collate-findings/history"),
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 360,
    );
  }
  return (
    <main
      id="page-content"
      tabIndex={-1}
      className={`collation-flow-main collation-question-screen ${leaving ? "collation-leaving" : ""}`}
    >
      <section
        className="flex min-h-0 flex-1 shrink! flex-col items-center justify-center gap-8 overflow-y-auto px-2 py-6 sm:gap-12"
        aria-label="Ask about your findings"
      >
        <Typography variant="h1" className="text-center font-normal">
          What would you like to find?
        </Typography>
        <form
          aria-label="Collation question"
          onSubmit={(event) => {
            event.preventDefault();
            void search();
          }}
          className="flex w-full max-w-4xl items-center gap-3 rounded-[2rem] border border-secondary/20 bg-background px-4 py-3 sm:px-6 sm:py-4"
        >
          <textarea
            aria-label="Question"
            rows={1}
            maxLength={500}
            placeholder="Ask about your findings…"
            value={question}
            disabled={busy}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            className="max-h-32 min-h-10 min-w-0 flex-1 resize-none bg-transparent py-2 text-base outline-none md:text-xl"
          />
          <Button
            type="submit"
            size="icon"
            className="size-11 shrink-0 rounded-full bg-secondary text-background hover:bg-secondary/90"
            aria-label="Find files"
            title="Find files"
            disabled={!canCollate || busy || question.trim().length < 3}
          >
            {busy ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <ArrowRight aria-hidden="true" />
            )}
          </Button>
        </form>
        {(error || !canCollate) && (
          <Typography
            variant="h5"
            role={error ? "alert" : "status"}
            className="max-w-2xl text-center"
          >
            {error || blockedReason}
          </Typography>
        )}
      </section>
      <footer className="flex shrink-0 justify-center">
        <Button
          variant="ghost"
          className="flex h-auto flex-col gap-1 px-8 py-3"
          aria-label="History"
          onClick={history}
          disabled={leaving}
        >
          <ChevronUp size={24} aria-hidden="true" />
          <div className="flex items-center gap-2">
            <History size={18} aria-hidden="true" />
            <Typography variant="h5" asChild>
              <span>History</span>
            </Typography>
          </div>
        </Button>
      </footer>
    </main>
  );
}
