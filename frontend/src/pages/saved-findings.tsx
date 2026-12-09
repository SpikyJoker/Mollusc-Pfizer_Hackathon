import { useEffect, useState } from "react";
import {
  CalendarDays,
  Download,
  FileText,
  Layers,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { api, type SavedFindingDetail, type SavedFindingItem } from "../api";
import { Typography } from "../components/ui/typography";
import { Button } from "../components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "../components/ui/dialog";
import FindingContent from "../components/finding-content";
import CalendarTimeTag from "../components/calendar-time-tag";
import { downloadCalendar } from "../workspace";

export default function SavedFindings() {
  const [items, setItems] = useState<SavedFindingItem[]>([]);
  const [query, setQuery] = useState("");
  const [type, setType] = useState("");
  const [project, setProject] = useState("");
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<SavedFindingItem | null>(null);
  const [detail, setDetail] = useState<SavedFindingDetail | null>(null);
  const [detailError, setDetailError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    api
      .savedFindings(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setItems(result.findings);
      })
      .catch((reason) => {
        if (!controller.signal.aborted) setError(reason.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [refresh]);
  useEffect(() => {
    setDetail(null);
    setDetailError("");
    if (!selected) return;
    const controller = new AbortController();
    api
      .savedFinding(selected.id, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setDetail(result);
      })
      .catch((reason) => {
        if (!controller.signal.aborted) setDetailError(reason.message);
      });
    return () => controller.abort();
  }, [selected]);
  async function exportFinding(item: SavedFindingItem) {
    setBusy(true);
    setError("");
    try {
      const value =
        detail?.item.id === item.id ? detail : await api.savedFinding(item.id);
      if (
        value.finding.type === "calendar_event" &&
        (value.finding.start || value.sourceCreatedAt)
      ) {
        downloadCalendar(value.finding, value.sourceCreatedAt || undefined);
      } else {
        const url = URL.createObjectURL(
          new Blob([value.text], { type: "text/plain;charset=utf-8" }),
        );
        const link = document.createElement("a");
        link.href = url;
        link.download = value.item.filename;
        document.body.append(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not export this finding.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function remove(item: SavedFindingItem) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api.deleteSavedFinding(item.id, item.digest);
      setItems((previous) => previous.filter((value) => value.id !== item.id));
      if (selected?.id === item.id) setSelected(null);
      setMessage("Finding moved to the Recycle Bin.");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not delete this finding.",
      );
    } finally {
      setBusy(false);
    }
  }
  const visible = items.filter(
    (item) =>
      (!type || item.type === type) &&
      (!project || item.project === project) &&
      `${item.title} ${item.excerpt} ${item.project || ""}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const projects = [
    ...new Set(
      items
        .map((item) => item.project)
        .filter((value): value is string => !!value),
    ),
  ].sort();
  return (
    <main
      id="page-content"
      tabIndex={-1}
      className="saved-findings-main mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col gap-3 overflow-hidden px-3 py-3 sm:px-6 md:gap-5 md:py-6"
    >
      <header className="flex max-h-[20dvh] shrink-0 items-start justify-between gap-3 overflow-y-auto">
        <div>
          <Typography variant="h1">View findings</Typography>
          <Typography variant="h5">
            Browse, export or delete your saved findings.
          </Typography>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Refresh findings"
          title="Refresh findings"
          disabled={loading || busy}
          onClick={() => setRefresh((value) => value + 1)}
        >
          <RefreshCw aria-hidden="true" />
        </Button>
      </header>
      <div className="flex shrink-0 flex-wrap gap-2">
        <input
          type="search"
          aria-label="Search saved findings"
          placeholder="Search findings"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="min-w-0 flex-1 basis-full rounded border border-accent-200 bg-background p-2"
        />
        <select
          aria-label="Finding type"
          value={type}
          onChange={(event) => setType(event.target.value)}
          className="rounded border border-accent-200 bg-background p-2"
        >
          <option value="">All types</option>
          <option value="organised_note">Notes</option>
          <option value="calendar_event">Calendar events</option>
          <option value="collated_finding">Collated findings</option>
        </select>
        <select
          aria-label="Finding project"
          value={project}
          onChange={(event) => setProject(event.target.value)}
          className="min-w-0 max-w-full rounded border border-accent-200 bg-background p-2"
        >
          <option value="">All projects</option>
          {projects.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
      </div>
      {error && (
        <Typography variant="h5" role="alert">
          {error}
        </Typography>
      )}
      {message && (
        <Typography variant="h5" role="status">
          {message}
        </Typography>
      )}
      <section
        aria-label="Saved findings"
        tabIndex={0}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-xl border border-accent-200 bg-background"
      >
        {loading ? (
          <Typography variant="h5" className="p-5">
            Loading findings…
          </Typography>
        ) : !visible.length ? (
          <Typography variant="h5" className="p-5">
            {items.length
              ? "No findings match your search."
              : "No saved findings yet. Finish reviewing a scan to save findings here."}
          </Typography>
        ) : (
          <Typography variant="ul" className="m-0! list-none p-0! [&>li]:m-0!">
            {visible.map((item) => (
              <Typography variant="p" asChild key={item.id}>
                <li className="flex min-w-0 items-center justify-between gap-2 border-b border-accent-200 p-3 last:border-0 sm:p-4">
                  <div className="min-w-0 flex-1">
                    <Button
                      variant="ghost"
                      className="h-auto min-w-0 max-w-full justify-start whitespace-normal p-0 text-left"
                      onClick={() => setSelected(item)}
                      aria-label={`View ${item.title}`}
                    >
                      {item.type === "collated_finding" ? (
                        <Layers
                          className="shrink-0"
                          size={20}
                          aria-hidden="true"
                        />
                      ) : item.type === "calendar_event" ? (
                        <CalendarDays
                          className="shrink-0"
                          size={20}
                          aria-hidden="true"
                        />
                      ) : (
                        <FileText
                          className="shrink-0"
                          size={20}
                          aria-hidden="true"
                        />
                      )}
                      <Typography variant="h4" asChild>
                        <span className="min-w-0 break-words">
                          {item.title}
                        </span>
                      </Typography>
                    </Button>
                    <Typography variant="h5" muted>
                      {[
                        item.type === "collated_finding"
                          ? "Collated finding"
                          : null,
                        item.project,
                        item.savedAt
                          ? new Date(item.savedAt).toLocaleDateString("en-GB")
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </Typography>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Export ${item.title}`}
                      title="Export finding"
                      disabled={busy}
                      onClick={() => void exportFinding(item)}
                    >
                      <Download aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${item.title}`}
                      title="Move finding to Recycle Bin"
                      disabled={busy}
                      onClick={() => void remove(item)}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              </Typography>
            ))}
          </Typography>
        )}
      </section>
      <Dialog
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <DialogContent
          aria-describedby={undefined}
          className="flex h-dvh min-h-0 w-screen max-w-none flex-col rounded-none sm:h-[80dvh] sm:w-[80vw] sm:max-w-none sm:rounded-lg"
        >
          <header className="flex max-h-[30dvh] shrink-0 items-start justify-between gap-3 overflow-y-auto pr-8">
            <DialogTitle className="min-w-0 flex-1 break-words font-normal">
              {selected?.title}
            </DialogTitle>
            {detail?.finding.type === "calendar_event" && (
              <div className="w-fit max-w-[55%] shrink-0 sm:max-w-full">
                <CalendarTimeTag event={detail.finding} />
              </div>
            )}
          </header>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto">
            {detailError || error ? (
              <Typography variant="h5" role="alert">
                {detailError || error}
              </Typography>
            ) : detail ? (
              <FindingContent finding={detail.finding} />
            ) : (
              <Typography variant="h5">Loading finding…</Typography>
            )}
          </div>
          {selected && (
            <footer className="flex shrink-0 justify-between gap-3">
              <Button
                variant="ghost"
                disabled={busy || !detail}
                onClick={() => void remove(selected)}
              >
                <Trash2 aria-hidden="true" />
                Delete
              </Button>
              <Button
                disabled={busy || !detail}
                onClick={() => void exportFinding(selected)}
              >
                <Download aria-hidden="true" />
                Export
              </Button>
            </footer>
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}
