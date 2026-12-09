import { useState } from "react";
import { Link } from "react-router-dom";
import { api, type FileChoice, type Finding, type ScanProgress } from "../api";
import { Button } from "../components/ui/button";
import { Typography } from "../components/ui/typography";
import SourceTextDialog from "../components/source-text-dialog";

export default function ReviewFiles({
  progress,
  findings,
  onComplete,
}: {
  progress: ScanProgress;
  findings: Finding[];
  onComplete: () => void;
}) {
  const covered = new Set(
    findings
      .filter((item) => item.decision === "confirmed")
      .flatMap(
        (item) => item.sources?.map((source) => source.fileId) || [item.fileId],
      ),
  );
  const [choices, setChoices] = useState<FileChoice[]>(() =>
    progress.files.map((file) => ({
      fileId: file.fileId,
      deleteOriginal:
        file.status === "processed" &&
        !!file.canReveal &&
        (progress.mode !== "collate" || covered.has(file.fileId)),
      allowAgain: false,
      saveOriginal: file.status === "processed" && progress.mode !== "collate",
      blacklistFolder: false,
    })),
  );
  const [prepared, setPrepared] = useState(false);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function update(
    fileId: string,
    key: keyof Omit<FileChoice, "fileId">,
    value: boolean,
  ) {
    setChoices((previous) =>
      previous.map((item) =>
        item.fileId === fileId ? { ...item, [key]: value } : item,
      ),
    );
  }
  async function finish() {
    setBusy(true);
    setError("");
    try {
      await api.finish(progress.scanId, choices, () => setPrepared(true));
      onComplete();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not finish. Your originals have been kept where cleanup failed.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main
      id="page-content"
      tabIndex={-1}
      className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col gap-3 overflow-hidden p-3 sm:p-6"
    >
      <header className="max-h-[25dvh] shrink-0 overflow-y-auto">
        <Typography variant="h2">Finish and organise files</Typography>
        <Typography variant="h5">
          Confirmed findings go to Documents/Mollusc/findingset-{"{datetime}"}.
          Archive for context saves an original copy alongside the findings.
          Remove original recycles the old copy after the archive is verified.
        </Typography>
        {progress.mode === "collate" && (
          <Typography variant="h5">
            Collation replaces library files represented by confirmed summaries.
            Archive any originals you still need for context.
          </Typography>
        )}
        <Typography variant="h5" muted>
          Without archiving, removed files go to the Recycle Bin. Mollusc
          library files expire after 30 days. Skipped files stay in place.
        </Typography>
      </header>
      {error && (
        <Typography variant="h5" role="alert">
          {error}
        </Typography>
      )}
      <input
        type="search"
        aria-label="Search cleanup files"
        placeholder="Search filenames or folders"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        className="shrink-0 rounded border border-accent-200 bg-background p-2"
      />
      <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-accent-200">
        <table className="w-full text-left">
          <thead className="sticky top-0 z-10 bg-background">
            <tr>
              {[
                "File",
                "Remove original",
                "Search again",
                "Archive for context",
                "Exclude folder",
                "View",
              ].map((label) => (
                <Typography key={label} variant="h5" asChild>
                  <th className="p-3 font-normal">{label}</th>
                </Typography>
              ))}
            </tr>
          </thead>
          <tbody>
            {progress.files
              .filter((file) =>
                file.status === "processed" && `${file.filename} ${file.folder || ""}`
                  .toLowerCase()
                  .includes(query.toLowerCase()),
              )
              .map((file) => {
                const item = choices.find(
                  (choice) => choice.fileId === file.fileId,
                )!;
                return (
                  <tr key={file.fileId} className="border-t border-accent-200">
                    <Typography variant="h5" asChild>
                      <td className="max-w-sm break-words p-3">
                        <Typography variant="h5">{file.filename}</Typography>
                        <Typography variant="h5" muted>
                          {file.folder}
                        </Typography>
                      </td>
                    </Typography>
                    {(
                      [
                        "deleteOriginal",
                        "allowAgain",
                        "saveOriginal",
                        "blacklistFolder",
                      ] as const
                    ).map((key) => (
                      <Typography key={key} variant="h5" asChild>
                        <td className="p-3">
                          <input
                            type="checkbox"
                            aria-label={`${key === "deleteOriginal" ? "Remove" : key === "saveOriginal" ? "Archive for context" : key === "allowAgain" ? "Search again" : "Exclude folder for"} ${file.filename}`}
                            checked={item[key]}
                            disabled={
                              busy ||
                              (prepared && key === "saveOriginal") ||
                              ((key === "deleteOriginal" ||
                                key === "saveOriginal") &&
                                file.status !== "processed") ||
                              (key === "deleteOriginal" && !file.canReveal) ||
                              (key === "blacklistFolder" && !file.canReveal)
                            }
                            onChange={(event) =>
                              update(file.fileId, key, event.target.checked)
                            }
                          />
                        </td>
                      </Typography>
                    ))}
                    <Typography variant="h5" asChild>
                      <td className="p-2">
                        <SourceTextDialog
                          scanId={progress.scanId}
                          files={[file]}
                        />
                      </td>
                    </Typography>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
      <footer className="flex max-h-[22dvh] shrink-0 flex-wrap items-center justify-between gap-3 overflow-y-auto">
        <Button variant="ghost" asChild disabled={busy || prepared}>
          <Link
            to="/review/all"
            aria-disabled={busy || prepared}
            onClick={(event) => {
              if (busy || prepared) event.preventDefault();
            }}
          >
            Back
          </Link>
        </Button>
        <Typography variant="h5" muted>
          {choices.filter((item) => item.deleteOriginal).length} originals
          selected for removal
        </Typography>
        <Button disabled={busy} onClick={() => void finish()}>
          {busy ? "Finishing…" : "Save and finish"}
        </Button>
      </footer>
    </main>
  );
}
