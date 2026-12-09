import { scanStages } from "./scan-stages";
export default function ScanProgressFooter({
  stepIndex,
  stagePercent,
}: {
  stepIndex: number;
  stagePercent: number | null;
}) {
  const percent =
    stagePercent === null
      ? undefined
      : (stepIndex * 100 + stagePercent) / scanStages.length;
  return (
    <footer className="z-10 w-full shrink-0 border-t border-accent-200 bg-background px-4 py-4 sm:px-6">
      <div
        className="flex gap-1"
        role="progressbar"
        aria-label="Scan progress"
        aria-valuenow={percent}
      >
        {scanStages.map(({ title }, index) => {
          const fill = Math.max(
            0,
            index < stepIndex
              ? 1
              : index === stepIndex
                ? (stagePercent ?? 0) / 100
                : 0,
          );
          return (
            <div
              className="relative h-3 flex-1 overflow-hidden rounded-sm bg-accent-100"
              key={title}
              aria-hidden="true"
            >
              <div
                className="h-full bg-linear-to-r from-primary-1 to-primary-2 transition-[clip-path] motion-reduce:transition-none"
                style={{
                  backgroundSize: scanStages.length * 100 + "% 100%",
                  backgroundPositionX:
                    (index / (scanStages.length - 1)) * 100 + "%",
                  clipPath: "inset(0 " + (1 - fill) * 100 + "% 0 0)",
                }}
              />
            </div>
          );
        })}
      </div>
    </footer>
  );
}
