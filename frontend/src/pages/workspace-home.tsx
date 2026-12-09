import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ScanLine } from "lucide-react";
import { Typography } from "../components/ui/typography";
import { Button } from "../components/ui/button";

export default function WorkspaceHome({
  active,
  needsReview,
  hasScan,
  canScan,
  starting,
  connecting,
  onStart,
  settingsPanel,
}: {
  active: boolean;
  needsReview: boolean;
  hasScan: boolean;
  canScan: boolean;
  starting: boolean;
  connecting: boolean;
  onStart: () => void;
  settingsPanel: ReactNode;
}) {
  return (
    <main
      id="page-content"
      tabIndex={-1}
      className="dashboard-main mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col gap-3 overflow-hidden px-3 py-3 sm:px-6 md:gap-6 md:py-6"
    >
      <header className="max-h-[20dvh] shrink-0 space-y-2 overflow-y-auto">
        <Typography variant="h1" className="">
          Make sense of your notes.
        </Typography>
        <Typography variant="h5">
          Turn scattered notes and documents into organised notes and calendar
          events.
        </Typography>
      </header>

      <div className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] gap-3 overflow-hidden md:grid-cols-5 md:grid-rows-[minmax(0,1fr)] md:gap-4">
        <section
          className="dashboard-scan-card flex max-h-[30dvh] min-h-0 items-start overflow-y-auto rounded-xl border border-accent-200 bg-background-hover p-4 md:col-span-3 md:max-h-none md:p-8 h-fit"
          aria-labelledby="scan-title"
        >
          <div className="w-full">
            <Typography variant="h4" asChild>
              <span className="dashboard-scan-icon mb-3 hidden text-primary-1 md:inline-flex">
                <ScanLine size={26} />
              </span>
            </Typography>
            <Typography variant="h2" className="" id="scan-title">
              Ready to scan
            </Typography>
            <Typography
              variant="h5"
              className="dashboard-scan-copy mt-3 hidden max-w-md md:block"
            >
              Scan your selected sources for notes, meetings and next steps.
            </Typography>
            <Button
              size="lg"
              className="mt-3 md:mt-5"
              onClick={onStart}
              disabled={!canScan}
            >
              <ScanLine size={18} /> {starting ? "Starting..." : "Start scan"}{" "}
              <ArrowRight className="ml-1" size={18} />
            </Button>
            {active && hasScan && (
              <Button variant="outline" asChild>
                <Link to="/scan">View current scan</Link>
              </Button>
            )}
            {needsReview && (
              <Button variant="outline" className="mt-3" asChild>
                <Link to="/review">Continue reviewing findings</Link>
              </Button>
            )}
            {!canScan && (
              <Typography variant="h4" className="mt-3 block">
                {needsReview
                  ? "Finish reviewing your findings and file choices before starting a new scan."
                  : connecting
                    ? "Connecting to the local backend..."
                    : active
                      ? "A scan is already in progress."
                      : "Select at least one available app and file type."}
              </Typography>
            )}
          </div>
        </section>

        {settingsPanel}
      </div>
    </main>
  );
}
