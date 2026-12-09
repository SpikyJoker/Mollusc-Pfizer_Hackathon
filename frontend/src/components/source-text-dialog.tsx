import { ChevronLeft, ChevronRight, FileText, Files } from "lucide-react";
import { useEffect, useState } from "react";
import { api, type SourceFile } from "../api";
import { Button } from "./ui/button";
import { Typography } from "./ui/typography";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "./ui/dialog";

export default function SourceTextDialog({
  scanId,
  files,
}: {
  scanId: string;
  files: SourceFile[];
}) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [content, setContent] = useState<
    { fileId: string; text?: string; error?: string }[]
  >([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setLoading(true);
    setIndex(0);
    setShowAll(false);
    setContent([]);
    Promise.all(
      files.map(async (file) => {
        try {
          const result = await api.sourceText(
            scanId,
            file.fileId,
            controller.signal,
          );
          return { fileId: file.fileId, text: result.text };
        } catch (reason) {
          return {
            fileId: file.fileId,
            error:
              reason instanceof Error
                ? reason.message
                : "Could not read this file.",
          };
        }
      }),
    ).then((results) => {
      if (!controller.signal.aborted) {
        setContent(results);
        setLoading(false);
      }
    });
    return () => controller.abort();
  }, [open, scanId, files]);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-12"
          aria-label={
            files.length > 1 ? "View original files" : "View original file"
          }
          title="View original files"
        >
          <FileText className="size-7" aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent
        aria-describedby={undefined}
        className="flex h-dvh min-h-0 w-screen max-w-none flex-col rounded-none sm:h-[80dvh] sm:w-[80vw] sm:max-w-none sm:rounded-lg"
      >
        <DialogTitle className="max-h-[20%] shrink-0 overflow-y-auto break-words pr-8 font-normal">
          {showAll ? "All files" : files[index]?.filename || "File"}
        </DialogTitle>
        {files.length > 1 && (
          <div
            className="flex shrink-0 items-center justify-between gap-3"
            role="group"
            aria-label="Source file navigation"
          >
            <Button
              variant="ghost"
              size="icon"
              aria-label="Previous file"
              title="Previous file"
              disabled={showAll || index === 0}
              onClick={() => setIndex((value) => value - 1)}
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
            <Typography variant="h5" muted>
              {showAll ? "All files" : `File ${index + 1} of ${files.length}`}
            </Typography>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="icon"
                aria-label={showAll ? "Show one file" : "Show all files"}
                title={showAll ? "Show one file" : "Show all files"}
                aria-pressed={showAll}
                onClick={() => setShowAll((value) => !value)}
              >
                {showAll ? (
                  <FileText aria-hidden="true" />
                ) : (
                  <Files aria-hidden="true" />
                )}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Next file"
                title="Next file"
                disabled={showAll || index >= files.length - 1}
                onClick={() => setIndex((value) => value + 1)}
              >
                <ChevronRight aria-hidden="true" />
              </Button>
            </div>
          </div>
        )}
        <div
          className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain"
          role="region"
          aria-label="Original file contents"
          tabIndex={0}
          key={showAll ? "all" : index}
        >
          {loading && (
            <Typography variant="h5" role="status">
              Loading original text�
            </Typography>
          )}
          {(showAll ? content : content.slice(index, index + 1)).map((item) => (
            <section key={item.fileId} className="space-y-2">
              {showAll && (
                <Typography variant="h4" className="break-words font-normal">
                  {files.find((file) => file.fileId === item.fileId)?.filename}
                </Typography>
              )}
              {item.error ? (
                <Typography variant="h5" role="alert">
                  {item.error}
                </Typography>
              ) : (
                <Typography variant="h5" asChild>
                  <pre className="whitespace-pre-wrap break-words">
                    {item.text || "This file contains no readable text."}
                  </pre>
                </Typography>
              )}
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
