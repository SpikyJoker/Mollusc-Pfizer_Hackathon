import { useState } from "react";
import { ChevronDown, X } from "lucide-react";
import { Typography } from "../ui/typography";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import {
  folderLabel,
  normalisePath,
  type FolderExclusion,
} from "../../workspace";

export default function ExcludedFolders({
  folders,
  onChange,
}: {
  folders: FolderExclusion[];
  onChange: (folders: FolderExclusion[]) => void;
}) {
  const [path, setPath] = useState("");
  const [label, setLabel] = useState<string | null>(null);
  const [error, setError] = useState("");
  const trimmedPath = path.trim();
  const defaultLabel = folderLabel(trimmedPath);

  function addFolder() {
    if (!trimmedPath) return;
    if (
      folders.some(
        (folder) => normalisePath(folder.path) === normalisePath(trimmedPath),
      )
    ) {
      setError("This folder is already excluded.");
      return;
    }
    onChange([
      ...folders,
      { path: trimmedPath, label: label?.trim() || defaultLabel },
    ]);
    setPath("");
    setLabel(null);
    setError("");
  }

  return (
    <details className="rounded-md border border-accent-200 bg-background-lighter">
      <Typography variant="h4" asChild>
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-3 text-primary-1 [&::-webkit-details-marker]:hidden">
          <Typography variant="h4" asChild>
            <span>Excluded folders ({folders.length})</span>
          </Typography>
          <ChevronDown size={16} aria-hidden="true" />
        </summary>
      </Typography>
      <div className="space-y-4 border-t border-accent-200 p-3">
        {folders.length ? (
          <Typography
            variant="ul"
            className="flex flex-wrap gap-2"
            aria-label="Excluded folders"
          >
            {folders.map((folder, index) => (
              <Typography key={folder.path + ":" + index} variant="p" asChild>
                <li className="min-w-0 max-w-full">
                  <button
                    type="button"
                    className="inline-flex max-w-full items-center gap-2 rounded-full bg-accent-100 px-3 py-1.5 hover:bg-background-active focus-visible:outline-primary-2"
                    aria-label={
                      "Remove " + folder.label + " (" + folder.path + ")"
                    }
                    title={folder.path}
                    onClick={() => {
                      onChange(
                        folders.filter((_, position) => position !== index),
                      );
                      setError("");
                    }}
                  >
                    <Typography variant="h4" asChild>
                      <span className="truncate">{folder.label}</span>
                    </Typography>
                    <X size={14} className="shrink-0" aria-hidden="true" />
                  </button>
                </li>
              </Typography>
            ))}
          </Typography>
        ) : (
          <Typography variant="h5">No folders excluded.</Typography>
        )}
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            addFolder();
          }}
        >
          <div className="space-y-1">
            <Typography variant="h4" asChild>
              <label htmlFor="exclusion-path" className="block">
                Folder path
              </label>
            </Typography>
            <Input
              id="exclusion-path"
              className="border-accent-300 text-accent"
              value={path}
              placeholder="Documents/Archive"
              aria-describedby="exclusion-help"
              onChange={(event) => {
                const nextPath = event.target.value;
                setPath(nextPath);
                if (!nextPath.trim()) setLabel(null);
                setError("");
              }}
            />
            <Typography variant="h5" id="exclusion-help">
              Subfolders are excluded too.
            </Typography>
          </div>
          {trimmedPath && (
            <div className="space-y-1">
              <Typography variant="h4" asChild>
                <label htmlFor="exclusion-label" className="block">
                  Display name (optional)
                </label>
              </Typography>
              <Input
                id="exclusion-label"
                className="border-accent-300 text-accent"
                value={label ?? defaultLabel}
                onChange={(event) => setLabel(event.target.value)}
              />
            </div>
          )}
          {error && (
            <Typography variant="h5" role="alert">
              {error}
            </Typography>
          )}
          <Button type="submit" size="sm" disabled={!trimmedPath}>
            Add folder
          </Button>
        </form>
      </div>
    </details>
  );
}
