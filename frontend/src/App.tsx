import { useEffect, useState } from "react";
import {
  ArrowDownToLine,
  ArrowRight,
  CalendarDays,
  ChevronDown,
  FileText,
  FolderOpen,
  ListChecks,
  ScanLine,
  Settings2,
  SquarePen,
  X,
} from "lucide-react";
import {
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import logo from "@/assets/logo-nobg-notext.png";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  downloadCalendar,
  downloadNote,
  findFiles,
  folderLabel,
  loadSettings,
  normalisePath,
  scanApps,
  scanFileTypes,
  settingsKey,
} from "./workspace";
import type { FolderExclusion, Settings } from "./workspace";

const steps = [
  {
    title: "Find readable files",
    detail: "Checking your selected sources for readable files.",
  },
  {
    title: "Check files",
    detail: "Checking the files found and applying your scan settings.",
  },
  {
    title: "Organise findings",
    detail: "Pulling together notes, meetings and next steps.",
  },
  {
    title: "Prepare your review",
    detail: "Getting your findings ready to review.",
  },
];

const ticksPerStep = 6;
const tickDuration = 280;
const processingStart = 2 * ticksPerStep;
const totalTicks = steps.length * ticksPerStep;

type ScannedFile = ReturnType<typeof findFiles>[number];

type TitleChoice = { preset?: number; custom?: string; editing?: boolean };

function ScanPage({
  tick,
  files,
  onCancel,
}: {
  tick: number;
  files: ScannedFile[];
  onCancel: () => void;
}) {
  const stepIndex = Math.min(Math.floor(tick / ticksPerStep), steps.length - 1);
  const isProcessing = tick >= processingStart;
  const discoveryProgress = Math.min(tick / ticksPerStep, 1);
  const processingProgress = Math.min(
    (tick - processingStart) / ticksPerStep,
    1,
  );
  const filesShown = isProcessing
    ? files.slice(0, Math.floor(processingProgress * files.length))
    : files.slice(0, Math.ceil(discoveryProgress * files.length));
  const emptyMessage =
    !files.length && tick >= ticksPerStep
      ? "No files matched your scan settings."
      : isProcessing
        ? "Processing files…"
        : "Looking for readable files…";
  const percent = Math.round((tick / totalTicks) * 100);

  return (
    <>
      <main
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 md:py-12"
        tabIndex={-1}
        id="page-content"
      >
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-3xl font-extrabold md:text-4xl">
            Scanning files
          </h1>
          <Button variant="outline" onClick={onCancel}>
            Cancel scan
          </Button>
        </header>
        <div className="grid items-start gap-6 md:grid-cols-5 md:gap-8">
          <section className="space-y-3 md:col-span-2" aria-label="Scan steps">
            <ol className="grid grid-cols-3 items-stretch overflow-hidden text-center md:grid-cols-1 md:grid-rows-3 md:text-left">
              {steps.map(({ title }, index) => {
                const offset = index - stepIndex;
                const isCurrent = offset === 0;
                const isVisible = Math.abs(offset) <= 1;
                const position =
                  offset < -1
                    ? "-translate-x-[200%] md:translate-x-0 md:-translate-y-[200%]"
                    : offset === -1
                      ? "-translate-x-full md:translate-x-0 md:-translate-y-full"
                      : offset === 0
                        ? "translate-x-0 translate-y-0"
                        : offset === 1
                          ? "translate-x-full md:translate-x-0 md:translate-y-full"
                          : "translate-x-[200%] md:translate-x-0 md:translate-y-[200%]";
                const emphasis = isCurrent
                  ? "bg-background-active font-extrabold text-primary-1"
                  : "scale-90 text-accent-800";

                return (
                  <li
                    key={title}
                    aria-current={isCurrent ? "step" : undefined}
                    aria-hidden={!isVisible}
                    className={
                      "col-start-2 row-start-1 flex items-center justify-center rounded-md px-2 py-3 text-sm transition-[translate,scale,opacity,background-color,color] duration-300 ease-in-out motion-reduce:transition-none md:col-start-1 md:row-start-2 md:justify-start md:text-lg " +
                      position +
                      " " +
                      emphasis +
                      (isVisible ? " opacity-100" : " opacity-0")
                    }
                  >
                    {title}
                  </li>
                );
              })}
            </ol>
            <p className="text-center text-sm md:text-left" role="status">
              {steps[stepIndex].detail}
            </p>
          </section>

          <section
            className="space-y-3 md:col-span-3"
            aria-labelledby="scan-files-title"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="scan-files-title" className="text-2xl font-extrabold">
                {isProcessing ? "Files processed" : "Files found"}
              </h2>
              <p role="status" className="text-sm">
                {isProcessing
                  ? filesShown.length + " of " + files.length
                  : filesShown.length +
                    (filesShown.length === 1 ? " file" : " files")}
              </p>
            </div>
            {!filesShown.length && <p className="text-sm">{emptyMessage}</p>}
            <ul className="space-y-3">
              {filesShown.map((file) => (
                <li key={file.id}>
                  <Card className="flex-row items-start gap-3 border-accent-200 p-4 text-sm">
                    <FileText
                      size={19}
                      className="shrink-0 text-primary-1"
                      aria-hidden="true"
                    />
                    <div>
                      <h3 className="font-extrabold">{file.filename}</h3>
                      <p>{file.excerpt}</p>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>

      <footer className="sticky bottom-0 z-10 w-full border-t border-accent-200 bg-background px-4 py-4 sm:px-6">
        <div
          className="flex gap-1"
          role="progressbar"
          aria-label="Scan progress"
          aria-valuenow={percent}
        >
          {steps.map(({ title }, index) => {
            const fill = Math.max(
              0,
              Math.min(1, (tick - index * ticksPerStep) / ticksPerStep),
            );
            return (
              <div
                className="relative h-3 flex-1 overflow-hidden rounded-sm bg-accent-100"
                key={title}
                aria-hidden="true"
              >
                <div
                  className="h-full bg-linear-to-r from-primary-1 to-primary-2 transition-[clip-path] motion-reduce:transition-none"
                  style={{
                    backgroundSize: steps.length * 100 + "% 100%",
                    backgroundPositionX:
                      (index / (steps.length - 1)) * 100 + "%",
                    clipPath: "inset(0 " + (1 - fill) * 100 + "% 0 0)",
                  }}
                />
              </div>
            );
          })}
        </div>
      </footer>
    </>
  );
}

function ExcludedFolders({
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
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-3 text-sm font-extrabold text-primary-1 [&::-webkit-details-marker]:hidden">
        <span>Excluded folders ({folders.length})</span>
        <ChevronDown size={16} aria-hidden="true" />
      </summary>
      <div className="space-y-4 border-t border-accent-200 p-3">
        {folders.length ? (
          <ul className="flex flex-wrap gap-2" aria-label="Excluded folders">
            {folders.map((folder, index) => (
              <li
                key={folder.path + ":" + index}
                className="min-w-0 max-w-full"
              >
                <button
                  type="button"
                  className="inline-flex max-w-full items-center gap-2 rounded-full bg-accent-100 px-3 py-1.5 text-sm hover:bg-background-active focus-visible:outline-primary-2"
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
                  <span className="truncate">{folder.label}</span>
                  <X size={14} className="shrink-0" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm">No folders excluded.</p>
        )}
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            addFolder();
          }}
        >
          <div className="space-y-1">
            <label
              htmlFor="exclusion-path"
              className="block text-sm font-extrabold"
            >
              Folder path
            </label>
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
            <p id="exclusion-help" className="text-xs">
              Subfolders are excluded too.
            </p>
          </div>
          {trimmedPath && (
            <div className="space-y-1">
              <label
                htmlFor="exclusion-label"
                className="block text-sm font-extrabold"
              >
                Display name (optional)
              </label>
              <Input
                id="exclusion-label"
                className="border-accent-300 text-accent"
                value={label ?? defaultLabel}
                onChange={(event) => setLabel(event.target.value)}
              />
            </div>
          )}
          {error && (
            <p className="text-sm" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" size="sm" disabled={!trimmedPath}>
            Add folder
          </Button>
        </form>
      </div>
    </details>
  );
}

function App() {
  const [settings, setSettings] = useState(loadSettings);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [tick, setTick] = useState<number | null>(null);
  const [hasResults, setHasResults] = useState(false);
  const [scanned, setScanned] = useState<ScannedFile[]>([]);
  const [seen, setSeen] = useState<string[]>([]);
  const [destination, setDestination] = useState("");
  const [chosenTitles, setChosenTitles] = useState<Record<string, TitleChoice>>(
    {},
  );
  const [feedback, setFeedback] = useState("");
  const canScan = settings.apps.length > 0 && settings.fileTypes.length > 0;

  useEffect(() => {
    try {
      localStorage.setItem(settingsKey, JSON.stringify(settings));
    } catch {
      // Settings remain available for the current session.
    }
  }, [settings]);

  useEffect(() => {
    document.getElementById("page-content")?.focus();
  }, [pathname]);

  useEffect(() => {
    if (pathname !== "/scan" || tick === null) return;
    const timer = window.setTimeout(() => {
      if (tick === totalTicks) {
        setSeen((previous) => [
          ...new Set([...previous, ...scanned.map((note) => note.id)]),
        ]);
        setHasResults(true);
        navigate("/review", { replace: true });
      } else {
        setTick(tick + 1);
      }
    }, tickDuration);
    return () => window.clearTimeout(timer);
  }, [navigate, pathname, scanned, tick]);

  function updateSetting<Key extends keyof Settings>(
    key: Key,
    value: Settings[Key],
  ) {
    setSettings((previous) => ({ ...previous, [key]: value }));
  }

  function updateTitle(id: string, change: TitleChoice) {
    setChosenTitles((previous) => ({
      ...previous,
      [id]: { ...previous[id], ...change },
    }));
  }

  function startScan() {
    setScanned(findFiles(settings, seen));
    setDestination(settings.folder.trim());
    setChosenTitles({});
    setFeedback("");
    setHasResults(false);
    setTick(0);
    navigate("/scan");
  }

  function cancelScan() {
    setTick(null);
    navigate("/", { replace: true });
  }

  const meeting = scanned.find((note) => note.kind === "meeting");

  return (
    <>
      <header className="w-full border-b border-accent-200 bg-background">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link
            to="/"
            onClick={() => setTick(null)}
            className="flex items-center gap-2 font-display text-xl font-extrabold"
          >
            <img src={logo} alt="" className="w-12" />
            Mollusc
          </Link>
        </div>
      </header>
      <Routes>
        <Route
          path="/"
          element={
            <main
              id="page-content"
              tabIndex={-1}
              className="w-full max-w-6xl px-4 py-8 sm:px-6 md:py-12"
            >
              <header className="mb-8 space-y-2">
                <span className="text-sm font-extrabold text-primary-1">
                  Manager workspace
                </span>
                <h1 className="font-display text-4xl font-extrabold md:text-5xl">
                  Make sense of your notes.
                </h1>
                <p>
                  Turn scattered notes and documents into organised notes and
                  calendar events.
                </p>
              </header>

              <div className="grid gap-4 md:grid-cols-5">
                <section
                  className="flex items-center rounded-xl border border-accent-200 bg-background-hover p-6 md:col-span-3 md:p-8"
                  aria-labelledby="scan-title"
                >
                  <div className="w-full">
                    <span className="mb-3 inline-flex text-primary-1">
                      <ScanLine size={26} />
                    </span>
                    <h2
                      className="font-display text-2xl font-extrabold"
                      id="scan-title"
                    >
                      Ready to scan
                    </h2>
                    <p className="mt-3 max-w-md">
                      Scan your selected sources for notes, meetings and next
                      steps.
                    </p>
                    <Button
                      size="lg"
                      className="mt-5"
                      onClick={startScan}
                      disabled={!canScan}
                    >
                      <ScanLine size={18} /> Start scan{" "}
                      <ArrowRight className="ml-1" size={18} />
                    </Button>
                    {!canScan && (
                      <small className="mt-3 block text-xs">
                        Select at least one app and one file type in scan
                        settings.
                      </small>
                    )}
                  </div>
                </section>

                <details className="group self-start rounded-xl border border-accent-200 bg-background p-5 md:col-span-2">
                  <summary className="flex cursor-pointer list-none items-center gap-2 text-primary-1 [&::-webkit-details-marker]:hidden">
                    <Settings2 size={21} aria-hidden="true" />
                    <span
                      className="font-display text-xl font-extrabold"
                      role="heading"
                      aria-level={2}
                    >
                      Scan settings
                    </span>
                    <ChevronDown
                      className="ml-auto transition-transform group-open:rotate-180 motion-reduce:transition-none"
                      size={18}
                      aria-hidden="true"
                    />
                  </summary>
                  <div className="mt-4 space-y-4">
                    <section
                      className="space-y-4"
                      aria-labelledby="scan-sources"
                    >
                      <h3
                        id="scan-sources"
                        className="font-extrabold text-primary-1"
                      >
                        Sources
                      </h3>
                      <ExcludedFolders
                        folders={settings.excludedFolders}
                        onChange={(folders) =>
                          updateSetting("excludedFolders", folders)
                        }
                      />
                      <fieldset className="space-y-1">
                        <legend className="mb-1 text-sm font-extrabold">
                          File types
                        </legend>
                        {scanFileTypes.map(({ id, label }) => (
                          <label
                            key={id}
                            className="flex items-center gap-2 text-sm"
                          >
                            <input
                              type="checkbox"
                              className="accent-primary-1"
                              checked={settings.fileTypes.includes(id)}
                              onChange={(event) =>
                                updateSetting(
                                  "fileTypes",
                                  event.target.checked
                                    ? [...settings.fileTypes, id]
                                    : settings.fileTypes.filter(
                                        (type) => type !== id,
                                      ),
                                )
                              }
                            />
                            {label}
                          </label>
                        ))}
                      </fieldset>
                      <fieldset className="space-y-1">
                        <legend className="mb-1 text-sm font-extrabold">
                          Apps to check
                        </legend>
                        {scanApps.map(({ id, label }) => (
                          <label
                            key={id}
                            className="flex items-center gap-2 text-sm"
                          >
                            <input
                              type="checkbox"
                              className="accent-primary-1"
                              checked={settings.apps.includes(id)}
                              onChange={(event) =>
                                updateSetting(
                                  "apps",
                                  event.target.checked
                                    ? [...settings.apps, id]
                                    : settings.apps.filter((app) => app !== id),
                                )
                              }
                            />
                            {label}
                          </label>
                        ))}
                      </fieldset>
                    </section>
                    <label className="flex items-center justify-between gap-3 border-b border-accent-200 pb-2 text-sm">
                      <span>
                        <strong>Recent files only</strong>
                        <small className="block text-xs">
                          Limit the scan to the past 7 days.
                        </small>
                      </span>
                      <input
                        className="accent-primary-1"
                        type="checkbox"
                        role="switch"
                        checked={settings.recent}
                        onChange={(event) =>
                          updateSetting("recent", event.target.checked)
                        }
                      />
                    </label>
                    <label className="flex items-center justify-between gap-3 border-b border-accent-200 pb-2 text-sm">
                      <span>
                        <strong>Skip previously scanned files</strong>
                        <small className="block text-xs">
                          Skip files already reviewed in this session.
                        </small>
                      </span>
                      <input
                        className="accent-primary-1"
                        type="checkbox"
                        role="switch"
                        checked={settings.skipSeen}
                        onChange={(event) =>
                          updateSetting("skipSeen", event.target.checked)
                        }
                      />
                    </label>
                    <label
                      className="block text-sm font-extrabold"
                      htmlFor="folder"
                    >
                      Target folder for gathered notes
                    </label>
                    <div className="flex items-center gap-2 text-primary-1">
                      <FolderOpen size={17} />
                      <Input
                        className="border-accent-300 text-accent"
                        id="folder"
                        value={settings.folder}
                        onChange={(event) =>
                          updateSetting("folder", event.target.value)
                        }
                        placeholder="Documents/Mollusc"
                      />
                    </div>
                  </div>
                </details>
              </div>
            </main>
          }
        />
        <Route
          path="/scan"
          element={
            tick === null ? (
              <Navigate to="/" replace />
            ) : (
              <ScanPage tick={tick} files={scanned} onCancel={cancelScan} />
            )
          }
        />
        <Route
          path="/review"
          element={
            hasResults ? (
              <main
                id="page-content"
                tabIndex={-1}
                className="w-full max-w-6xl space-y-5 px-4 py-8 sm:px-6 md:py-12"
              >
                <header className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-2">
                    <h1 className="font-display text-4xl font-extrabold">
                      Review your findings
                    </h1>
                    <p>
                      {scanned.length === 1
                        ? "1 file reviewed"
                        : scanned.length + " files reviewed"}
                    </p>
                  </div>
                  <Button variant="outline" asChild>
                    <Link to="/">Back to scan settings</Link>
                  </Button>
                </header>
                {!scanned.length && (
                  <p>
                    Try selecting more apps or file types, or checking your
                    excluded folders and other scan settings.
                  </p>
                )}
                <div className="grid gap-3 md:grid-cols-2">
                  {meeting && (
                    <Card className="items-start gap-3 border-accent-200 p-5">
                      <span className="text-primary-1">
                        <CalendarDays size={22} />
                      </span>
                      <div>
                        <span className="text-sm font-extrabold text-primary-1">
                          Calendar event
                        </span>
                        <h3 className="font-extrabold">
                          Weekly delivery check-in
                        </h3>
                      </div>
                      <p>{meeting.excerpt}</p>
                      <p className="text-sm break-words">
                        From {meeting.filename}
                      </p>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="mt-auto self-end text-accent hover:bg-background-hover hover:text-primary-1 focus-visible:ring-primary-2"
                        aria-label="Download calendar event"
                        title="Download calendar event"
                        onClick={() => {
                          downloadCalendar();
                          setFeedback("Calendar download started.");
                        }}
                      >
                        <ArrowDownToLine aria-hidden="true" />
                      </Button>
                    </Card>
                  )}
                  {scanned
                    .filter((note) => note.kind === "note")
                    .map((reviewNote) => {
                      const choice = chosenTitles[reviewNote.id];
                      const presetIndex = choice?.preset ?? 0;
                      const editing = choice?.editing ?? false;
                      const title = editing
                        ? (choice?.custom ?? "").trim()
                        : reviewNote.titles[presetIndex];
                      const titleId = "note-title-" + reviewNote.id;
                      const toggleLabel = editing
                        ? "Choose a preset title"
                        : "Write a custom title";

                      return (
                        <Card
                          className="items-start gap-3 border-accent-200 p-5"
                          key={reviewNote.id}
                        >
                          <span className="text-primary-1">
                            <FileText size={22} />
                          </span>
                          <div>
                            <span className="text-sm font-extrabold text-primary-1">
                              Organised note
                            </span>
                            <h3 className="font-extrabold">
                              {reviewNote.filename}
                            </h3>
                          </div>
                          <p>{reviewNote.excerpt}</p>
                          <div className="w-full space-y-1 text-sm">
                            <label htmlFor={titleId}>
                              {editing ? "Custom title" : "Suggested title"}
                            </label>
                            <div className="flex items-center gap-2">
                              {editing ? (
                                <Input
                                  id={titleId}
                                  autoFocus
                                  className="border-accent-300 text-accent"
                                  value={choice?.custom ?? ""}
                                  onChange={(event) =>
                                    updateTitle(reviewNote.id, {
                                      custom: event.target.value,
                                    })
                                  }
                                  placeholder="Enter a title"
                                />
                              ) : (
                                <select
                                  id={titleId}
                                  className="h-9 min-w-0 flex-1 rounded-md border border-accent-300 bg-background px-2"
                                  value={presetIndex}
                                  onChange={(event) =>
                                    updateTitle(reviewNote.id, {
                                      preset: Number(event.target.value),
                                    })
                                  }
                                >
                                  {reviewNote.titles.map((preset, index) => (
                                    <option key={preset} value={index}>
                                      {preset}
                                    </option>
                                  ))}
                                </select>
                              )}
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-accent hover:bg-background-hover hover:text-primary-1 focus-visible:ring-primary-2"
                                aria-label={toggleLabel}
                                title={toggleLabel}
                                onClick={() =>
                                  updateTitle(reviewNote.id, {
                                    editing: !editing,
                                  })
                                }
                              >
                                {editing ? (
                                  <ListChecks aria-hidden="true" />
                                ) : (
                                  <SquarePen aria-hidden="true" />
                                )}
                              </Button>
                            </div>
                          </div>
                          <div
                            className="flex flex-wrap gap-2"
                            aria-label="Suggested tags"
                          >
                            {reviewNote.tags.map((tag) => (
                              <span
                                className="rounded-md bg-accent-100 px-2 py-1 text-xs"
                                key={tag}
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                          {destination && (
                            <p className="text-sm break-words">
                              Target folder · {destination}
                            </p>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="mt-auto self-end text-accent hover:bg-background-hover hover:text-primary-1 focus-visible:ring-primary-2"
                            aria-label="Download organised note"
                            title="Download organised note"
                            disabled={!title}
                            onClick={() => {
                              downloadNote(reviewNote, title);
                              setFeedback("Markdown download started.");
                            }}
                          >
                            <ArrowDownToLine aria-hidden="true" />
                          </Button>
                        </Card>
                      );
                    })}
                </div>
                <p className="text-sm" role="status">
                  {feedback}
                </p>
              </main>
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default App;
