import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import MarkdownContent from "../markdown-content";
import { Typography } from "../ui/typography";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import type { ScanStageProps } from "./scan-stage-types";

export default function ScanStageFiles({
  progress,
  onCancel,
  cancelling,
  processing = false,
  failed = false,
}: ScanStageProps & { processing?: boolean; failed?: boolean }) {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const isProcessing = processing && !failed;
  const preparing = progress.stage === "prepare_review" && progress.status === "running";
  const [reviewSeconds, setReviewSeconds] = useState(0);
  useEffect(() => {
    setReviewSeconds(0);
    if (!preparing) return;
    const started = Date.now();
    const timer = window.setInterval(() => setReviewSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [preparing]);
  const eligibleCount = progress.files.filter(file => file.status !== "skipped" && file.status !== "filtered").length;
  const filesShown = isProcessing
    ? progress.files.filter(
        (file) => file.status === "processed" || file.status === "filtered",
      )
    : progress.files;
  const visibleFiles = filesShown.filter((file) => !hidden.has(file.fileId));
  const emptyMessage = isProcessing
    ? "Processing files..."
    : "Looking for readable files...";
  return (
    <section
      className="flex min-h-0 min-w-0 flex-col gap-4 overflow-hidden md:col-span-3"
      aria-labelledby="scan-files-title"
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <Typography variant="h2" id="scan-files-title" className="">
          {isProcessing ? "Files processed" : "Files found"}
        </Typography>

        {!failed && (
          <Button
            variant="outline"
            onClick={onCancel}
            disabled={
              cancelling || ["failed", "cancelled"].includes(progress.status)
            }
          >
            {cancelling ? "Cancelling..." : "Cancel scan"}
          </Button>
        )}
      </div>

      {failed ? (
        <Typography variant="h5">
          The scan could not finish. Your files have not been changed. Return to
          scan settings to try again.
        </Typography>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <Typography variant="h5" role="status" className="shrink-0">
            {isProcessing
              ? progress.processedCount + " of " + eligibleCount
              : filesShown.filter((file) => file.status !== "filtered").length +
                (filesShown.filter((file) => file.status !== "filtered")
                  .length === 1
                  ? " file"
                  : " files")}
          </Typography>
          {preparing && <div role="status" className="flex shrink-0 items-center gap-2">
            <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            <Typography variant="h5" muted>Checking connections and preparing your review · {reviewSeconds}s</Typography>
          </div>}

          <div
            role="region"
            aria-label="Scan file list"
            tabIndex={0}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1 focus-visible:outline-2 focus-visible:outline-primary-1"
          >
            {!visibleFiles.length && (
              <Typography variant="h5">{emptyMessage}</Typography>
            )}

            <Typography variant="ul" className="m-0 list-none p-1">
              {visibleFiles.map((file) => (
                <Typography key={file.fileId} variant="p" asChild>
                  <li
                    className={`scan-file-row m-0! min-w-0 list-none ${collapsed.has(file.fileId) ? "scan-file-collapsed" : ""}`}
                    data-file-id={file.fileId}
                    data-filtered={file.status === "filtered" || undefined}
                    onTransitionEnd={(event) => {
                      if (
                        event.target === event.currentTarget &&
                        event.propertyName === "grid-template-rows" &&
                        collapsed.has(file.fileId)
                      )
                        setHidden((previous) =>
                          new Set(previous).add(file.fileId),
                        );
                    }}
                  >
                    <div className="min-h-0 overflow-hidden">
                      <div
                        className={
                          file.status === "filtered"
                            ? "scan-file-exit pb-3"
                            : "pb-3"
                        }
                        onAnimationEnd={(event) => {
                          if (
                            event.target === event.currentTarget &&
                            file.status === "filtered"
                          )
                            setCollapsed((previous) =>
                              new Set(previous).add(file.fileId),
                            );
                        }}
                      >
                        <Card className="min-w-0 flex-row items-start gap-3 border-accent-200 p-4">
                          <div className="min-w-0">
                            <Typography variant="h4" className="break-words">
                              {file.filename}
                            </Typography>
                            <MarkdownContent>
                              {file.excerpt ?? ""}
                            </MarkdownContent>
                            {file.skipReason && <Typography variant="h5" muted>{file.skipReason}</Typography>}
                          </div>
                        </Card>
                      </div>
                    </div>
                  </li>
                </Typography>
              ))}
            </Typography>
          </div>
        </div>
      )}
    </section>
  );
}
