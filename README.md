# Mollusc

Mollusc helps managers turn notes and documents into organised notes and calendar events.

After extraction, the local LLM identifies evidence-backed relationships across notes and calendar events. Duplicate facts collapse to one finding; complementary information is synthesized into a concise statement, preserving existing calendar timing. New information must cite a novel supporting phrase rather than inventing a topic. Original text is available on demand through an icon-only modal with previous/next controls and a scrollable all-files view; source transcripts and relationship explanations are not shown on the review card. The groups, original notes and relationship evidence are saved in the local SQLite database; unchanged candidate sets reuse saved relationship decisions. Date and source filters work on the complete group. Review shows one finding at a time with Confirm and Reject actions. The all-findings table supports Not decided, Confirmed and Rejected states. Draft status changes and filters take effect when Apply is pressed. Finding titles in the overview export directly. Notes export as plain-text .txt files with no generated tags, source filenames, or source paths; calendar events export as .ics. Done submits all decisions and finishes review. Unknown calendar dates stay visibly unknown; exported calendar files use a labelled creation-date placeholder only when required.

## Run locally

On Windows, start the full stack from the repository root with automatic NVIDIA GPU detection:

```powershell
.\start-docker.ps1
```

This builds both application images and includes the GPU override when an NVIDIA GPU is detected. With `-Samples`, it includes both `sample-data/files` and `sample-data/distributed files` and captures Windows creation timestamps for Docker, whose mounts do not expose them. Rerun the launcher after adding sample files to refresh this metadata. Relative appointments use creation date, falling back to modification date only when creation date is unavailable. Empty and whitespace-only documents are skipped before inference. Use `-Cpu` to explicitly run on CPU, or `-Samples` to scan the sample dataset. Prefer this launcher for subsequent rebuilds so Ollama is not accidentally recreated without GPU access. Confirm the loaded model's processor with `docker compose exec ollama ollama ps`.

For a portable CPU-only startup:

```sh
docker compose up --build
```

This builds the frontend and backend and starts Ollama. The frontend is available at `http://localhost:3000`, and backend API documentation is at `http://127.0.0.1:8177/docs`. Startup waits for Ollama and the selected model to be ready. The default model is Mistral. Set `OLLAMA_MODEL` in the root `.env` file to use another model, such as `qwen3.5:4b`.

Ollama may need time to load the model on the first scan. The backend allows up to 300 seconds without a response packet, configurable with `OLLAMA_READ_TIMEOUT`, and keeps the model loaded for 15 minutes after use. For NVIDIA acceleration include `-f docker-compose.gpu.yml` on every Compose `up` command, including when using the sample dataset override. Omitting that override recreates Ollama without GPU access.

On Windows, the default `start-docker.ps1` launcher discovers ready local fixed and removable drives and mounts them read-only at `/drives/C`, `/drives/D`, etc. It exports Word's recent-document lists and Windows Recent file metadata into the ignored `.mollusc` directory. This snapshot is refreshed whenever the launcher runs. Word selection includes Word documents and Word-history paths of any selected supported file type; Text files includes plain text/Markdown and Windows Recent candidates. Windows Recent does not identify the text editor that opened a file. Native Windows scans read current history on each scan. Sticky Notes and Apple Notes retain their dedicated app connectors.

Discovery checks drive roots and arbitrary descendants such as Work and Jobsearch, including job application folders. It prunes standard OS/application folders, games, pictures/photos, video/audio, package/cache folders and user exclusions. It does not follow symlinks or directory junctions, scan unmounted partitions, automatically use network drives, or scan its own export folder. Permission-denied folders are skipped. Recently opened history items can qualify for Recent files even when their contents were last modified earlier.

Directory listing and metadata reads use four I/O worker threads, adjustable with `MOLLUSC_DISCOVERY_WORKERS` (1�16). Tasks are bounded and cancellation stops workers. LLM calls remain sequential to avoid GPU contention. Supported file types are still selected in the UI (`.docx`, `.txt`, `.md`).

The plain portable Compose configuration mounts only your home profile at `/host`; it now searches the whole mounted profile rather than just Documents/Desktop/Downloads. Extra drives require explicit mounts or the Windows launcher. `-Samples` stays isolated to the two sample folders. `MOLLUSC_DOCUMENT_ROOTS` overrides and constrains the search roots, including history paths. Set `MOLLUSC_HOST_HOME` in `.env` to change the profile mount.

Exports are written to the project's `exports` directory, mounted at `/exports`. Use a relative target folder such as `Mollusc` in the UI. Set `MOLLUSC_EXPORT_DIR` in `.env` to use another host export directory. Scan history uses a persistent Docker volume.

Ollama reuses the host's `~/.ollama` directory by default, including downloaded models. Set `MOLLUSC_OLLAMA_DIR` in `.env` to change that directory. A missing selected model is downloaded on startup. Ollama is reachable by the backend at `http://ollama:11434` inside the Compose network.

For NVIDIA GPU acceleration, use:

```sh
docker compose -f docker-compose.yml -f docker-compose.gpu.yml up --build
```

Docker Desktop must have GPU support available. The base Compose file also runs on CPU.

On Windows, use the host backend for app-managed Sticky Notes and other native app access:

```powershell
.\start-local.ps1
```

This stops the container backend and container Ollama, starts the frontend, and runs the Windows backend against native Ollama. Use `-DownloadModel` to install a missing model. Keep the terminal open while using the app. Stop the host backend before switching back to the full Compose stack, so port 8177 is available.

For frontend development, run Vite directly:

From the repository root:
Run the frontend

```sh
cd frontend
npm ci
npm run dev
```

Open the local URL printed by Vite. Use `npm run build` to type-check the app and generate a production bundle.

## Example workflow

Select sources and set scan preferences, then start a scan. Review the files as they appear, choose from suggested titles, and download plain-text notes or calendar events. Scan settings are stored in the browser. After reviewing every finding, press Done to open file choices, then Save and finish. Confirmed findings are written as plain text in Documents/Mollusc/findingset-{datetime}. The overview title also downloads individual text/calendar exports. Events with missing timing are flagged for review.

Run the backend directly on Windows or macOS so it can read your saved documents and app notes. With Python 3.11 or newer and Ollama installed, run these commands from the repository root in a second terminal.

```sh
ollama pull mistral
python -m pip install -r backend/requirements.txt
python -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8177
```

The frontend connects to `http://127.0.0.1:8177`. Set `VITE_API_BASE_URL` in `frontend/.env.local` to use another backend URL, then restart Vite. The API documentation is at `http://127.0.0.1:8177/docs`.

Native file discovery checks the user profile and mounted local drives, with system/application/media exclusions and application recent-file history. Relative save destinations resolve from your home directory. Content hashes persist in `~/.mollusc/history.sqlite3`, while scan progress and findings last for the backend process lifetime. Set `MOLLUSC_STATE_DIR` to change the history location, `OLLAMA_BASE_URL` to change the local inference endpoint, or `OLLAMA_MODEL` to select an installed model.

The scan settings show the actual folders the backend checks. In Docker, use the displayed `/host/...` paths for absolute folder exclusions. The host-backend mode uses native Windows or macOS paths.

## Behaviour tests

The Cucumber and Playwright suite runs the browser against an isolated FastAPI test host. Install the backend dependencies, then run `npm ci`, `npx playwright install chromium` and `npm test` from `frontend`. See [the test instructions](frontend/tests/README.md) for coverage, reports and environment setup.

## License

MIT. See [LICENSE](LICENSE).

# Show scanned files in Explorer or Finder

Use **Show in folder** on the Files found page to select a document in your platform's file manager. With a native Windows/macOS backend, this works directly. The Windows `start-docker.ps1` launcher starts the native helper in the background for file reveal, reviewed cleanup and retention. If starting Compose directly, run `./start-file-manager.ps1` alongside it. The helper listens only on `127.0.0.1:8178`, accepts scan/file identifiers from the local UI, and resolves the original path through the backend. On macOS, run `.venv/bin/python -m uvicorn app.host_file_manager:app --app-dir backend --host 127.0.0.1 --port 8178`. Set `MOLLUSC_HOST_HOME` in the helper's environment if Docker mounts a different home directory. Database-backed notes have no individual file to reveal.

Desktop distribution with Electron, a bundled Python backend and native Ollama remains the final packaging step.

## Finish, repeat detection and the document library

Done opens a fixed-height file-choice table. Each discovered file has controls for removing its original, preserving it in the library, allowing future scans of identical content, excluding its parent folder, and reading its original text. Processed originals default to preservation and removal from their old location (a verified copy followed by recycling the original). Skipped/unreadable files stay in place. Without preservation, removal goes to the platform Recycle Bin/Trash. Files changed since scanning are kept. Completion can be retried without exporting another findingset. After export has started, original-preservation choices are locked; remaining originals can still be kept and repeat/exclusion choices changed.

SHA-256 hashes become permanent only when file completion succeeds. SQLite is permanent local storage; a text file is not required. Native state lives in `~/.mollusc/history.sqlite3`; Docker uses the persistent `backend_state` volume. Skip previously scanned files defaults on (existing browser settings migrate once). Editing content creates a new digest and makes it eligible again. Search again removes a digest from the persistent skip set, including for a file already skipped in this scan. Excluded directories persist in the same database. Do not use `docker compose down -v` if you want to retain that state.

`Documents/Mollusc` is always excluded from ordinary discovery. A small lexical retrieval step selects up to eight library candidates; the LLM decides actual relationships, so library-only findings do not appear on their own in a normal scan. Collate Mollusc library is a separate mode that scans only library documents, synthesises relationships, and uses the same review and cleanup flow. Explicit project names (such as RTB) are extracted by the existing model call and verified against source text. Normal findingsets can contain project subfolders; collation places project findings under `Mollusc/RTB/findingset-{datetime}`. No project name is invented if none is stated.

Tracked library files expire after **30 days**, checked at startup and hourly while the native backend or Docker's native helper is running. Expiry sends only tracked, unchanged files to the Recycle Bin; user-added or edited files are kept. Collating and saving a fresh summary starts a new retention period for that summary. The hidden library retention index stores relative paths, saved timestamps and hashes, not document contents. Transient relationship/synthesis bodies are securely removed from SQLite on completion; content remains in user-owned library files rather than a permanent app corpus. Recycle Bin contents remain recoverable until the OS or user empties it.

The Windows launcher respects the redirected Documents folder and mounts only Mollusc's library writable; drive mounts remain read-only. Set `MOLLUSC_LIBRARY_DIR` for a custom host library (both launcher and helper), or `MOLLUSC_LIBRARY_ROOT` for a native backend. Docker's internal library path is `/library`.

Discovery skips common software support files (README, LICENSE, changelog, SKILL, agent/instruction/prompt files, etc.) and editor-extension trees. Files over 2 MiB are rejected before copying; extracted notes over 1,500 words or 12,000 characters are skipped before inference, approximately three pages rather than an exact layout-dependent page count.

Folders containing a .git directory or file are excluded in their entirety, including nested files, recent-history candidates, and explicitly selected subfolders inside a repository.

During discovery, one bounded producer continues CPU filesystem traversal while the existing local LLM screens batches of up to eight titles and opening previews (at most 1,200 characters per file). Clearly irrelevant content is marked `filtered` and never enters full extraction/finding inference. Ambiguous, missing or invalid decisions keep the file; if screening fails, remaining candidates receive full analysis. Screening never removes originals or records them as permanently processed. Full model inference remains sequential after screening, avoiding concurrent requests competing for GPU memory.

Filtered scan rows briefly tint red, slide left and fade, then collapse so remaining files move up. Reduced-motion preferences use immediate removal. Files found retains an AI filtered status/filter for inspecting original text. Progress `foundCount` excludes AI-filtered candidates; `filteredCount` reports them separately.

The header switches between **Scan** (`/`, the home page) and **Collate findings** (`/collate-findings`). Collate findings has a separate collation launch card with a cooler secondary-swatch tint and no scan settings. Collation reads the library regardless of Scan's selected apps/file types. Both modes share the in-progress/review lock; completion and cancellation return collation to its own page.

**View findings** (`/findings`) lists saved finding documents from all findingsets, including project folders, independently of the current scan. Search titles/text previews, filter by project or type, press a title to read it, and use export/delete actions. Calendar exports use the saved event timing; undated events use the retained source-creation fallback when available, otherwise export as text. Delete moves only that finding document to the Recycle Bin; archived context and other findings are kept. A changed-file hash prevents deleting an outdated version. Old `/mollusc-findings` links redirect to Collate findings. Expired/moved/deleted documents are not listed.

## Question-led collation

Collate findings is now a focused two-step interaction: ask a question and choose **Find relevant files**, inspect the matching previews, then press **Submit**. Click files to exclude them and use Undo to restore choices. The full-library collation button has been removed from the page. Local lexical retrieval ranks saved findings and archived context, retains older matching notes, caches unchanged text in memory, and returns at most six candidates. Only explicitly selected passages (up to 2,800 characters each) are sent to Ollama in one answer request. This is lightweight lexical retrieval, not semantic embeddings; precise person/project names help.

The answer separates facts from tentative connections, with verbatim source quotations and a text viewer. Assumptions require citations to at least two selected files; missing/unknown/non-verbatim citations are omitted. A changed supporting file requires a fresh search. Stop cancels the answer, retries retain selections, and source files are not changed by this flow. The separate review screen offers Accept, Reject and Export; Accept saves the finding, while Reject removes its pending state. Demonstration data is deliberately deferred.

Pending collations persist in SQLite for three days; at most sixteen are cached in memory. The transient text cache is capped at 256 files. Existing full-library scan mode remains an API compatibility path, not the default Collate findings experience.

## Staged collation and pending history

Collate findings now opens with a centred question field. Submitting opens a separate file-selection screen: click a file to exclude it, use the Undo icon to restore exclusions, and Submit only when the selection is ready. Processing and single-finding review each have their own screen. Accept writes the finding to the user library; Reject discards the pending result. Export stays available both before and after either decision. If the selected evidence contains a single cited calendar event, its existing timing is preserved and tentative connections stay labelled unconfirmed in its description.

The History footer (up chevron and rewind-clock icon) animates into a Pending collations page. Unfinished file choices, processing and review are persisted locally for **three days**, including across app restarts. Leaving processing does not cancel generation. Interrupted processing after a backend restart returns to file selection for resubmission. Accepted/rejected entries are removed from pending history. Pending snapshots and quotations are securely removed from SQLite at expiry; source files and accepted library findings keep their separate retention rules. This replaces the earlier transient 15-minute question-session behavior.

Collated responses answer the specific question rather than reciting incidental note metadata. Display prose and compact calendar tags use dates such as `23/11 at 12pm`; machine timestamps remain unchanged for export. The repeated participant list and canned �Possible connection (unconfirmed)� prefix are omitted. Possible explanations use natural tentative wording and their actual reasoning. If an agenda is requested but only a meeting time is available, the model must report that the requested information is unavailable, producing no accept-able finding. Existing pending prose is formatted on read; resubmit an old collation to regenerate its reasoning under the stricter question-relevance instructions.
