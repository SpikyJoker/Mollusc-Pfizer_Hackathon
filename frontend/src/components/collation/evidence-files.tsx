import { FileText } from "lucide-react";
import type { CollationSource } from "../../api";
import { Typography } from "../ui/typography";
import { Button } from "../ui/button";
import MarkdownContent from "../markdown-content";

export default function EvidenceFiles({
  sources,
  selected,
  busy,
  onToggle,
  onView,
}: {
  sources: CollationSource[];
  selected: string[];
  busy: boolean;
  onToggle: (id: string) => void;
  onView: (source: CollationSource) => void;
}) {
  return (
    <Typography
      variant="ul"
      className="m-0! grid list-none gap-3 p-0! md:grid-cols-2 [&>li]:m-0!"
    >
      {sources.map((source) => (
        <Typography variant="p" asChild key={source.sourceId}>
          <li className="min-w-0 rounded-lg border border-accent-200 bg-background p-4">
            <div className="flex items-start justify-between gap-3">
              <Typography variant="h4" asChild>
                <label className="flex min-w-0 items-start gap-3">
                  <input
                    className="mt-1 shrink-0"
                    type="checkbox"
                    aria-label={`Use ${source.filename}`}
                    checked={selected.includes(source.sourceId)}
                    disabled={busy}
                    onChange={() => onToggle(source.sourceId)}
                  />
                  <Typography variant="h4" asChild>
                    <span className="min-w-0 break-words">{source.title}</span>
                  </Typography>
                </label>
              </Typography>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Read ${source.filename}`}
                title="Read file text"
                onClick={() => onView(source)}
              >
                <FileText aria-hidden="true" />
              </Button>
            </div>
            <Typography variant="h5" muted className="mt-2 break-words">
              {source.filename}
              {source.savedAt
                ? ` · Saved ${new Date(source.savedAt).toLocaleDateString("en-GB")}`
                : ""}
            </Typography>
            <div className="mt-3 line-clamp-5">
              <MarkdownContent>{source.excerpt}</MarkdownContent>
            </div>
          </li>
        </Typography>
      ))}
    </Typography>
  );
}
