import { Typography } from "@/components/ui/typography";
import type { Finding } from "../api";
import type { FilePreview } from "../search";
import { sourcesFor } from "../search";

export default function FindingSources({
  finding,
  files,
  onSelect,
}: {
  finding: Finding;
  files: FilePreview[];
  onSelect: (fileId: string) => void;
}) {
  return (
    <div className="w-full space-y-1 text-sm">
      <Typography
        variant="ul"
        className="space-y-1"
        aria-label="Sources for this finding"
      >
        {sourcesFor(finding, files).map((source) => (
          <Typography variant="h6" asChild>
            <li key={source.fileId}>
              <button
                className="max-w-full break-words text-left text-primary-1 underline underline-offset-2"
                title={source.folder}
                aria-label={`Filter findings from ${source.filename}`}
                onClick={() => onSelect(source.fileId)}
              >
                {source.filename}
              </button>
            </li>
          </Typography>
        ))}
      </Typography>
    </div>
  );
}
