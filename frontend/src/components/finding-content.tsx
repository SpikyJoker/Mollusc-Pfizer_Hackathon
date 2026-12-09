import MarkdownContent from "./markdown-content";
import { Typography } from "./ui/typography";
import type { Finding } from "../api";

export default function FindingContent({
  finding,
  showParticipants = true,
}: {
  finding: Finding;
  showParticipants?: boolean;
}) {
  return (
    <>
      <div
        role="region"
        aria-label="Finding description"
        tabIndex={0}
        className="max-h-[48dvh] overflow-y-auto overscroll-contain pr-2 focus-visible:outline-2 focus-visible:outline-primary-1"
      >
        <MarkdownContent>
          {finding.type === "calendar_event"
            ? finding.description
            : finding.body}
        </MarkdownContent>
      </div>
      {finding.type === "calendar_event" && (
        <div className="space-y-2 break-words">
          {finding.location && (
            <Typography
              variant="h5"
              muted
              aria-label="Location"
              className="border-l-2 border-accent-200 pl-3"
            >
              {finding.location}
            </Typography>
          )}
          {showParticipants &&
            !finding.collated &&
            !!finding.participants.length && (
              <Typography variant="h5">
                {finding.participants.join(", ")}
              </Typography>
            )}
        </div>
      )}
    </>
  );
}
