# Fictional sample documents

14 plain-text and Markdown files for manual testing. All names, projects and organisations are fictional. Nothing is automatically inserted into findings: these are real input documents that the model must read. `manifest.json` records each file's purpose, encoding and modification date. This guide and the manifest sit outside the scanned `files` folder.

## Scan only this dataset with Docker

From the repository root:

```powershell
.\.venv\Scripts\python.exe sample-data/generate.py
docker compose -f docker-compose.yml -f docker-compose.samples.yml up -d --build
```

If you use the GPU override, include `-f docker-compose.gpu.yml` before the samples override. In Mollusc, enable **Text files**, select `.txt` and `.md`, turn off skipping previously processed files, and run a scan. Disable the recent-files restriction to include the archive. A complete unrestricted scan should discover **14 files**; the recent seven-day setting should discover **11 files** immediately after generation. Model-produced finding counts can vary.

To return to normal document discovery:

```powershell
docker compose -f docker-compose.yml up -d
```

Keep your usual GPU override in that command if applicable. For a native backend, set `MOLLUSC_DOCUMENT_ROOTS` to the absolute path of `sample-data/files` before starting it. Restart the local file-manager helper after updating this code to test **Show in folder** with the sample Docker mount. It maps that mount to this repository's dataset automatically; set `MOLLUSC_SAMPLE_ROOT` before starting the helper if you keep the dataset elsewhere.

## Suggested checks

| Check | Inputs and expected behaviour |
| --- | --- |
| Complete event | Release readiness review, walkthrough and induction have explicit dates, times, locations and participants. |
| Incomplete timing | Equipment collection has a date but no agreed time; its time tag should default to 00:00 on that date, mark the time as assumed, and require timing review. |
| Notes without meetings | Support handover, feedback and training contain actions without booked appointments. |
| Related context | The LLM should identify links between current Harbor notes, the original rollout decision and export investigation. Inspect the automatically created Related notes cards and their explanations. Every source should remain visible; the exact number of links can vary by model. |
| Inner range | Select source-modified dates and inner Today. A combined note needs at least one source modified today. |
| Outer range | Add an outer range from 30 days ago through today to retain the Harbor archive. Tighten it to the past seven days to exclude older contributing sources. |
| Search | Search `export`, `rota`, `onboarding`, `José` or `Café`; try folder filters and AND/OR matching. File search covers filenames and extracted previews. |
| Encodings and names | Accented filenames/text and UTF-16 training notes should be readable. |
| Empty results | Exclude the Harbor, Operations and People folders, leaving only No findings. Expect zero useful findings from settings, logs and an empty file. |
| File manager | Reveal a sample file and confirm the correct source is selected. |

Dates are anchored to the generation date in Europe/London. Re-run the generator on another day to refresh them. This rewrites the named sample files and their timestamps. Use `--date 2026-11-19` for a fixed reference date. The dataset contains no intentionally corrupt files, so extraction warnings should not be expected.
