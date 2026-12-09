import { ChevronDown, FolderOpen, Settings2 } from "lucide-react";
import { Typography } from "../ui/typography";
import { Input } from "../ui/input";
import ExcludedFolders from "./excluded-folders";
import type { Capabilities } from "../../api";
import { scanApps, scanFileTypes, type Settings } from "../../workspace";

export type UpdateScanSetting = <Key extends keyof Settings>(
  key: Key,
  value: Settings[Key],
) => void;
export default function ScanSettings({
  settings,
  capabilities,
  availableApps,
  updateSetting,
}: {
  settings: Settings;
  capabilities: Capabilities | null;
  availableApps: (typeof scanApps)[number][];
  updateSetting: UpdateScanSetting;
}) {
  return (
    <details className="scan-settings group h-fit max-h-full min-h-0 w-full min-w-0 self-start overflow-y-auto overscroll-contain rounded-xl border border-accent-200 bg-background p-5 [scrollbar-gutter:stable] open:h-full md:col-span-2">
      <Typography variant="h4" asChild>
        <summary className="sticky top-0 z-10 flex cursor-pointer list-none items-center gap-2 bg-background text-primary-1 shadow-[0_-1.25rem_0_var(--background)] [&::-webkit-details-marker]:hidden">
          <Settings2 size={21} aria-hidden="true" />
          <Typography variant="h4" asChild>
            <span className="" role="heading" aria-level={2}>
              Scan settings
            </span>
          </Typography>
          <ChevronDown
            className="ml-auto transition-transform group-open:rotate-180 motion-reduce:transition-none"
            size={18}
            aria-hidden="true"
          />
        </summary>
      </Typography>
      <div className="mt-4 space-y-4 pr-1">
        <section className="space-y-4" aria-labelledby="scan-sources">
          {!!capabilities?.documentLocations?.length && (
            <details className="text-sm sm:text-xs max-[360px]:text-[0.5rem]">
              <Typography variant="h4" asChild>
                <summary>Drives and folders searched</summary>
              </Typography>
              <Typography variant="ul" className="mt-2 space-y-1 break-words">
                {capabilities.documentLocations.map((location) => (
                  <Typography key={location.path} variant="p" asChild>
                    <li>
                      {location.path}
                      {!location.available && " (unavailable)"}
                    </li>
                  </Typography>
                ))}
              </Typography>
            </details>
          )}
          <Typography variant="h3" id="scan-sources" className="text-primary-1">
            Sources
          </Typography>
          <ExcludedFolders
            folders={settings.excludedFolders}
            onChange={(folders) => updateSetting("excludedFolders", folders)}
          />
          <fieldset className="space-y-1">
            <Typography variant="h4" asChild>
              <legend className="mb-1">File types</legend>
            </Typography>
            {scanFileTypes.map(({ id, label }) => (
              <Typography key={id} variant="h4" asChild>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="accent-primary-1"
                    checked={settings.fileTypes.includes(id)}
                    onChange={(event) =>
                      updateSetting(
                        "fileTypes",
                        event.target.checked
                          ? [...settings.fileTypes, id]
                          : settings.fileTypes.filter((type) => type !== id),
                      )
                    }
                  />
                  {label}
                </label>
              </Typography>
            ))}
          </fieldset>
          <fieldset className="space-y-1">
            <Typography variant="h4" asChild>
              <legend className="mb-1">Apps to check</legend>
            </Typography>
            {availableApps.map(({ id, label }) => (
              <Typography key={id} variant="h4" asChild>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="accent-primary-1"
                    disabled={
                      !capabilities?.apps.find((app) => app.id === id)
                        ?.available
                    }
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
                  {id === "notepad" && capabilities?.platform === "other"
                    ? "Text files"
                    : label}
                  {!capabilities?.apps.find((app) => app.id === id)
                    ?.available && " (unavailable)"}
                </label>
              </Typography>
            ))}
          </fieldset>
        </section>
        <Typography variant="h4" asChild>
          <label className="flex items-center justify-between gap-3 border-b border-accent-200 pb-2">
            <Typography variant="h4" asChild>
              <span>
                <Typography variant="p" asChild>
                  <strong>Recent files only</strong>
                </Typography>
                <Typography variant="h4" className="block">
                  Limit the scan to the past 7 days.
                </Typography>
              </span>
            </Typography>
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
        </Typography>
        <Typography variant="h4" asChild>
          <label className="flex items-center justify-between gap-3 border-b border-accent-200 pb-2">
            <Typography variant="h4" asChild>
              <span>
                <Typography variant="p" asChild>
                  <strong>Skip previously scanned files</strong>
                </Typography>
                <Typography variant="h4" className="block">
                  Skip content successfully processed in earlier scans.
                </Typography>
              </span>
            </Typography>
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
        </Typography>
        <Typography variant="h4" asChild>
          <label className="block" htmlFor="folder">
            Target folder for gathered notes
          </label>
        </Typography>
        {capabilities?.exportRoot && (
          <Typography variant="h5" className="">
            Save inside {capabilities.exportRoot} using a relative folder name.
          </Typography>
        )}
        <div className="flex items-center gap-2 text-primary-1">
          <FolderOpen size={17} />
          <Input
            className="border-accent-300 text-accent"
            id="folder"
            value={settings.folder}
            onChange={(event) => updateSetting("folder", event.target.value)}
            placeholder="Documents/Mollusc"
          />
        </div>
      </div>
    </details>
  );
}
