import SourceTextDialog from "../components/source-text-dialog";
import { Typography } from "@/components/ui/typography";
import { FileText, FolderOpen } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api, type ScanProgress } from "../api";
import { useState } from "react";
import SearchFiltersPanel from "../components/search-filters";
import { filterFiles, initialFilters } from "../search";

export default function ScanFilesPage({
  progress,
  hasFindings,
}: {
  progress: ScanProgress;
  hasFindings: boolean;
}) {
  const [filters, setFilters] = useState({ ...initialFilters });
  const [opening, setOpening] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  async function showFile(fileId: string) {
    setOpening(fileId);
    setMessage("");
    try {
      await api.reveal(progress.scanId, fileId);
      setMessage("File shown in your file manager.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not show this file in its folder.",
      );
    } finally {
      setOpening(null);
    }
  }
  const files = filterFiles(progress.files, filters);
  return (
    <main
      id="page-content"
      tabIndex={-1}
      className="w-full max-w-4xl space-y-6 px-4 py-8 sm:px-6 md:py-12"
    >
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <Typography variant="h1" className="">
            Files found
          </Typography>
          <Typography variant="h5">
            {progress.files.length === 1
              ? "1 file found during this scan"
              : `${progress.files.length} files found during this scan`}
          </Typography>
        </div>
        <Button variant="outline" asChild>
          <Link to={hasFindings ? "/review" : "/no-findings"}>
            Back to scan results
          </Link>
        </Button>
      </header>
      <SearchFiltersPanel
        filters={filters}
        onChange={setFilters}
        files={progress.files}
      />
      {message && (
        <Typography variant="h5" role="status">
          {message}
        </Typography>
      )}
      {progress.files.length > 0 && (
        <Typography variant="h5" className="" role="status">
          {files.length} of {progress.files.length} files
        </Typography>
      )}
      {progress.files.length === 0 ? (
        <Typography variant="h5">
          No files matched your scan settings.
        </Typography>
      ) : (
        <Typography
          variant="ul"
          className="space-y-3"
          aria-label="Files found during the scan"
        >
          {files.map((file) => (
            <Typography variant="p" asChild>
              <li key={file.fileId}>
                <Card className="flex-row items-start gap-3 border-accent-200 p-4 sm:p-5">
                  <FileText
                    size={22}
                    className="mt-0.5 shrink-0 text-primary-1"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <Typography variant="h2" className="break-words">
                        {file.filename}
                      </Typography>
                      <Typography variant="h4" asChild>
                        <span className="">
                          {file.status === "processed"
                            ? "Processed"
                            : file.status === "filtered"
                              ? "AI filtered"
                              : file.status === "skipped"
                                ? "Skipped"
                                : "Found"}
                        </span>
                      </Typography>
                    </div>
                    <SourceTextDialog scanId={progress.scanId} files={[file]} />
                    {file.skipReason && <Typography variant="h5" muted>{file.skipReason}</Typography>}
                    {file.folder && (
                      <Typography variant="h5" className="break-all">
                        {file.folder}
                      </Typography>
                    )}
                    {file.modifiedAt && (
                      <Typography variant="h5" className="">
                        Modified {new Date(file.modifiedAt).toLocaleString()}
                      </Typography>
                    )}
                    {file.lastUsedAt && (
                      <Typography variant="h5" muted>
                        Last opened {new Date(file.lastUsedAt).toLocaleString()}
                      </Typography>
                    )}
                    <Button
                      variant="outline"
                      disabled={opening !== null || file.canReveal === false}
                      aria-label={`Show ${file.filename} in folder`}
                      onClick={() => showFile(file.fileId)}
                    >
                      <FolderOpen size={16} aria-hidden="true" />
                      {opening === file.fileId
                        ? "Opening folder…"
                        : "Show in folder"}
                    </Button>
                    {file.canReveal === false && (
                      <Typography variant="h5" className="">
                        This note is stored inside its app and has no individual
                        file to reveal.
                      </Typography>
                    )}
                  </div>
                </Card>
              </li>
            </Typography>
          ))}
        </Typography>
      )}
      {progress.files.length > 0 && files.length === 0 && (
        <Typography variant="h5" role="status">
          No files match these filters. Clear filters to see all files found.
        </Typography>
      )}
      <Button asChild>
        <Link to="/">Go to home</Link>
      </Button>
    </main>
  );
}
