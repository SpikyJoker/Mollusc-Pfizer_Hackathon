import { Link } from "react-router-dom";
import { Typography } from "../components/ui/typography";
import { Button } from "../components/ui/button";
import { scanStages } from "../components/scan/scan-stages";
import ScanStepList from "../components/scan/scan-step-list";
import ScanProgressFooter from "../components/scan/scan-progress-footer";
import ScanStageFiles from "../components/scan/scan-stage-files";
import type { ScanStageProps } from "../components/scan/scan-stage-types";

export default function ScanProgressPage(props: ScanStageProps) {
  const { progress } = props;
  const stepIndex = Math.max(
    0,
    scanStages.findIndex(
      (stage) => stage.id === (progress.stage ?? "discover"),
    ),
  );
  const stage = scanStages[stepIndex];
  const collating = progress.mode === "collate";

  const failed = progress.status === "failed";
  return (
    <>
      <main
        className="scan-main min-h-0 w-full flex-1 overflow-hidden px-4 py-4 sm:px-6 md:py-8"
        tabIndex={-1}
        id="page-content"
      >
        <div className="grid h-full min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-4 md:grid-cols-5 md:grid-rows-1 md:gap-8">
          <section
            className="scan-sidebar flex max-h-[40dvh] min-h-0 flex-col gap-4 overflow-y-auto md:col-span-2 md:mr-auto md:h-full md:max-h-none md:gap-6 md:border-r-1 md:pr-4"
            aria-labelledby="scan-heading"
          >
            <Typography variant="h1" id="scan-heading">
              {failed
                ? "Processing stopped"
                : collating
                  ? "Collating findings"
                  : "Scanning files"}
            </Typography>
            <div className={failed ? "hidden" : "space-y-3"}>
              <ScanStepList stepIndex={stepIndex} />
              <Typography
                variant="h5"
                muted
                className="text-center md:text-left"
                role="status"
              >
                {progress.status === "queued"
                  ? "Waiting to start "
                  : collating && stepIndex === 0
                    ? "Finding relevant notes in your Mollusc library."
                    : stage.detail}
              </Typography>
            </div>
          </section>
          <ScanStageFiles
            {...props}
            failed={failed}
            processing={["organise", "prepare_review"].includes(
              progress.stage || "",
            )}
          />
        </div>
      </main>
      {!failed && (
        <ScanProgressFooter
          stepIndex={stepIndex}
          stagePercent={progress.stagePercent}
        />
      )}
      {failed && (
        <Button asChild>
          <Link to={collating ? "/collate-findings" : "/"}>
            {collating ? "Collate findings" : "Dashboard"}
          </Link>
        </Button>
      )}
    </>
  );
}
