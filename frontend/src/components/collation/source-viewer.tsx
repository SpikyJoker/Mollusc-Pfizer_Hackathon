import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { api, type CollationEntry } from "../../api";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import { Typography } from "../ui/typography";
import { Button } from "../ui/button";

export default function CollationSourceViewer({
  entry,
  sourceId,
  onClose,
}: {
  entry: CollationEntry;
  sourceId: string | null;
  onClose: () => void;
}) {
  const [current, setCurrent] = useState(sourceId);
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState("");
  useEffect(() => setCurrent(sourceId), [sourceId]);
  useEffect(() => {
    setText(null);
    setError("");
    if (!current) return;
    const abort = new AbortController();
    api
      .collationSource(entry.searchId, current, abort.signal)
      .then((value) => {
        if (!abort.signal.aborted) setText(value.text);
      })
      .catch((reason) => {
        if (!abort.signal.aborted) setError(reason.message);
      });
    return () => abort.abort();
  }, [current, entry.searchId]);
  const index = entry.sources.findIndex(
    (source) => source.sourceId === current,
  );
  return (
    <Dialog
      open={!!sourceId}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        className="flex h-dvh min-h-0 w-screen max-w-none flex-col rounded-none sm:h-[80dvh] sm:w-[80vw] sm:max-w-none sm:rounded-lg"
      >
        <DialogTitle className="break-words pr-8 font-normal">
          {entry.sources[index]?.filename}
        </DialogTitle>
        {entry.sources.length > 1 && (
          <div className="flex shrink-0 justify-between">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Previous file"
              disabled={index <= 0}
              onClick={() => setCurrent(entry.sources[index - 1].sourceId)}
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Next file"
              disabled={index >= entry.sources.length - 1}
              onClick={() => setCurrent(entry.sources[index + 1].sourceId)}
            >
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto whitespace-pre-wrap break-words">
          <Typography variant="h5" role={error ? "alert" : undefined}>
            {error || text || "Loading file text…"}
          </Typography>
        </div>
      </DialogContent>
    </Dialog>
  );
}
