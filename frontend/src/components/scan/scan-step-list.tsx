import { Typography } from "../ui/typography";
import { scanStages } from "./scan-stages";
export default function ScanStepList({ stepIndex }: { stepIndex: number }) {
  return (
    <Typography variant="p" asChild>
      <ol
        aria-label="Scan steps"
        className="grid grid-cols-3 items-stretch overflow-hidden text-center md:grid-cols-1 md:grid-rows-3 md:text-left"
      >
        {scanStages.map(({ title }, index) => {
          const offset = index - stepIndex;
          const isCurrent = offset === 0;
          const isVisible = Math.abs(offset) <= 1;
          const position =
            offset < -1
              ? "-translate-x-[200%] md:translate-x-0 md:-translate-y-[200%]"
              : offset === -1
                ? "-translate-x-full md:translate-x-0 md:-translate-y-full"
                : offset === 0
                  ? "translate-x-0 translate-y-0"
                  : offset === 1
                    ? "translate-x-full md:translate-x-0 md:translate-y-full"
                    : "translate-x-[200%] md:translate-x-0 md:translate-y-[200%]";
          const emphasis = isCurrent
            ? "bg-background-active text-primary-1"
            : "scale-90 text-accent-800";

          return (
            <li
              key={title}
              aria-current={isCurrent ? "step" : undefined}
              aria-hidden={!isVisible}
              className={[
                "col-start-2 row-start-1 flex items-center justify-center rounded-md px-2 py-3 transition-[translate,scale,opacity,background-color,color] duration-300 ease-in-out motion-reduce:transition-none md:col-start-1 md:row-start-2 md:justify-start",
                position,
                emphasis,
                isVisible ? "opacity-100" : "opacity-0",
              ].join(" ")}
            >
              <Typography variant="largeText">{title}</Typography>
            </li>
          );
        })}
      </ol>
    </Typography>
  );
}
