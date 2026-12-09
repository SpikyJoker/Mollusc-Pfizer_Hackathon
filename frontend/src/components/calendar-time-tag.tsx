import { Typography } from "@/components/ui/typography";
import type { CalendarEvent } from "../api";

export default function CalendarTimeTag({
  event,
  compact = false,
}: {
  event: CalendarEvent;
  compact?: boolean;
}) {
  const format = (value: string) => {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return null;
    const zone = /(?:Z|[+-]\d{2}:?\d{2})$/.test(value) ? event.timeZone : "UTC";
    const date =
      zone === "UTC" && !/(?:Z|[+-]\d{2}:?\d{2})$/.test(value)
        ? new Date(value + "Z")
        : parsed;
    const day = new Intl.DateTimeFormat("en-GB", {
      day: compact ? "2-digit" : "numeric",
      month: compact ? "2-digit" : "short",
      ...(compact ? {} : { year: "numeric" as const }),
      timeZone: zone,
    }).format(date);
    const clock = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: compact ? "h12" : "h23",
      timeZone: zone,
    }).format(date);
    return {
      day,
      clock: compact
        ? clock
            .replace(/:00(?=\s*[ap]m)/i, "")
            .replace(/\s/g, "")
            .replace(/^0/, "")
        : clock,
    };
  };
  const unknown =
    !event.start ||
    event.dateSource === "source" ||
    event.dateSource === "unknown";
  const start = !unknown && event.start ? format(event.start) : null;
  const end = !unknown && event.end ? format(event.end) : null;
  if (compact)
    return (
      <div
        aria-label="Calendar timing"
        className="w-fit max-w-full rounded-lg border border-accent-200 bg-accent-100 px-3 py-2"
      >
        <Typography variant="h4" asChild>
          <span>
            {start
              ? `${start.day} at ${start.clock}${end ? `�${end.day === start.day ? "" : end.day + " at "}${end.clock}` : ""}`
              : "Date unknown"}
          </span>
        </Typography>
        {event.timingAssumed && start && (
          <Typography variant="h5" muted>
            Time needs review
          </Typography>
        )}
      </div>
    );
  return (
    <div
      aria-label="Calendar timing"
      className="flex w-fit max-w-full flex-wrap items-baseline gap-x-2 gap-y-1 rounded-lg border border-accent-200 bg-accent-100 px-3 py-2 text-left text-xs sm:block sm:shrink-0 sm:text-right"
    >
      {start ? (
        <>
          <Typography variant="h4" asChild>
            <time dateTime={event.start!} className="sm:block">
              {start.day}
            </time>
          </Typography>
          <Typography variant="h4" asChild>
            <span className="sm:block">
              {start.clock}
              {end
                ? `–${end.day === start.day ? "" : end.day + " "}${end.clock}`
                : ""}
            </span>
          </Typography>
          {event.timingAssumed && (
            <Typography variant="h4" asChild>
              <span className="basis-full sm:mt-1 sm:block">
                {event.dateSource === "source"
                  ? "Source date · midnight assumed"
                  : "Midnight assumed"}
              </span>
            </Typography>
          )}
        </>
      ) : (
        <Typography variant="h4" asChild>
          <span>Date unknown</span>
        </Typography>
      )}
    </div>
  );
}
