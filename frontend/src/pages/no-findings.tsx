import { useState } from "react";
import { Typography } from "@/components/ui/typography";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

export default function NoFindingsPage({
  foundCount,
  filteredCount = 0,
  ignoredCount = 0,
  homePath = "/",
  onFinish,
}: {
  foundCount: number;
  filteredCount?: number;
  ignoredCount?: number;
  homePath?: string;
  onFinish?: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function finish() {
    if (!onFinish || busy) return;
    setBusy(true);
    setError("");
    try {
      await onFinish();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not finish this scan.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main
      id="page-content"
      tabIndex={-1}
      className="flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-12 text-center sm:px-6 md:py-16"
    >
      <svg
        viewBox="0 0 320 240"
        role="img"
        aria-labelledby="empty-filter-title"
        className="mb-6 w-64 max-w-full text-primary-1 sm:w-72"
      >
        <title id="empty-filter-title">
          Dirt fills a filter, with nothing coming out into the empty tray
          below.
        </title>
        <defs>
          <clipPath id="empty-filter-bowl">
            <path d="M64 70h192l-77 86v35h-38v-35Z" />
          </clipPath>
        </defs>
        <circle cx="160" cy="114" r="100" className="fill-background-hover" />
        <path d="M64 70h192l-77 86v35h-38v-35Z" className="fill-background" />
        <g clipPath="url(#empty-filter-bowl)">
          <path
            d="m62 93 24-7 19 8 20-12 21 9 25-6 22 10 24-9 20 5 23-4v42H62Z"
            fill="#ac8764"
          />
          <g fill="#78583e">
            <ellipse
              cx="106"
              cy="105"
              rx="8"
              ry="5"
              transform="rotate(-18 106 105)"
            />
            <ellipse cx="146" cy="106" rx="6" ry="4" />
            <ellipse
              cx="183"
              cy="102"
              rx="9"
              ry="5"
              transform="rotate(20 183 102)"
            />
            <circle cx="126" cy="119" r="3" />
            <circle cx="162" cy="118" r="4" />
            <circle cx="209" cy="114" r="3" />
          </g>
          <path
            d="M106 133h108"
            stroke="currentColor"
            strokeWidth="4"
            strokeDasharray="2 7"
          />
        </g>
        <g
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M64 70h192l-77 86v35h-38v-35Z" />
          <path d="M58 70h204M99 218v8h122v-8" />
        </g>
        <g fill="#ac8764">
          <ellipse
            cx="133"
            cy="46"
            rx="8"
            ry="5"
            transform="rotate(-25 133 46)"
          />
          <circle cx="170" cy="32" r="4" />
          <ellipse
            cx="192"
            cy="52"
            rx="6"
            ry="4"
            transform="rotate(20 192 52)"
          />
        </g>
      </svg>
      <div role="alert" className="max-w-xl space-y-4">
        <Typography variant="h1" className="">
          No findings
        </Typography>
        <Typography variant="h5" className="">
          {foundCount === 0 && filteredCount > 0
            ? `The initial AI check filtered out ${filteredCount} unrelated files. There are no findings to review; the original files were kept.`
            : foundCount === 0 && ignoredCount > 0
              ? "All matching files were already reviewed. There are no new files to scan."
              : foundCount === 0
                ? "No files matched your scan settings, so there are no findings to review."
                : `The scan found ${foundCount === 1 ? "1 file" : `${foundCount} files`}, but produced no notes or calendar events to organise.`}
        </Typography>
      </div>
      {error && (
        <Typography variant="h5" role="alert">
          {error}
        </Typography>
      )}
      <div className="mt-8 flex w-full max-w-sm flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
        <Button size="lg" asChild>
          <Link to={homePath}>
            {homePath === "/" ? "Go to home" : "Back to Collate findings"}
          </Link>
        </Button>
        <Button size="lg" variant="outline" asChild>
          <Link to="/scan-files">View files found</Link>
        </Button>
        {onFinish ? (
          <Button variant="ghost" disabled={busy} onClick={() => void finish()}>
            {busy ? "Finishing…" : "Finish file choices"}
          </Button>
        ) : (
          <Button variant="ghost" asChild>
            <Link to="/review/files">Finish file choices</Link>
          </Button>
        )}
      </div>
    </main>
  );
}
