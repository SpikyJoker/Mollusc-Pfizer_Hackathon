# Mollusc backend interface

Contract for the local FastAPI scan service. See the README for starting the service on the host.

The Docker runtime reports platform `other`. It offers saved Word documents through `word` and plain-text/Markdown files through `notepad`, displayed as Text files. Native app-managed notes use the host backend. Docker discovery uses the mounted host document locations and saves inside the configured writable export mount.

## Start and track a scan

| Request                       | Response                                                                                                             |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `GET /scan-capabilities`      | The host platform (`windows` or `mac`), available app connectors, and supported file extensions.                     |
| `POST /scans`                 | `202 Accepted` with a `scanId`. Accepts the settings below and starts a background job.                              |
| `GET /scans/{scanId}`         | The latest status, stage progress, counts and file previews. The frontend can poll this while the scan page is open. |
| `POST /scans/{scanId}/cancel` | Requests cancellation. The job reports `cancelled` after cleanup.                                                    |
| `GET /scans/{scanId}/results` | Findings for a completed scan, including an empty list when nothing matched.                                         |

The scan request uses the frontend's existing settings shape:

```json
{
  "apps": ["word", "notepad", "sticky-notes"],
  "fileTypes": ["docx", "txt", "md"],
  "excludedFolders": [{ "path": "AppData", "label": "AppData" }],
  "recent": true,
  "skipSeen": true,
  "folder": "Documents/Mollusc"
}
```

- Report connector IDs as `word` on Windows and macOS, `notepad` and `sticky-notes` on Windows, and `apple-notes` on macOS. Report availability per connector so the UI can show which apps can be checked on this machine.
- Discover readable files from the selected apps and their document locations. For app-managed notes, apply the file-type filter to the representation the connector extracts, such as text or Markdown.
- Validate app IDs and file types. Apply the folder exclusions before staging files, including child directories. Match bare names against directory names and paths against directory paths. The display label is UI metadata. When `recent` is enabled, use the last seven days based on the source's modified timestamp.
- Hash file contents or extracted note text. When `skipSeen` is enabled, skip content whose review and file choices were previously completed. A cancelled or failed extraction can be retried, and edited content has a new hash.
- Stage readable content in a per-scan temporary directory, run extraction and inference locally, and clean up the directory on completion, cancellation or failure.

### Progress response

Capabilities return `{ platform, apps: [{ id, available }], fileTypes, documentLocations: [{ path, available }], warnings }`. Document locations identify the actual folders checked by the backend process. When no document locations are accessible, file scans fail with a readable error. The progress response uses `files` for previews and includes `scanId`, `warnings` (a list of messages), and `error` (a message or null). The cancellation route returns HTTP 202 with the latest progress snapshot.

=======

> > > > > > > develop/frontend
> > > > > > > Return `status` as `queued`, `running`, `completed`, `cancelled`, or `failed`. While running, return `stage` as `discover`, `check`, `organise`, or `prepare_review`, in that order. Return `stagePercent` (0â€“100, or null if unknown) for the active progress segment, along with `foundCount`, `processedCount`, and a list of file previews. Each preview has a stable `fileId`, `filename`, `appId`, a short `excerpt` when available, and a status such as `found`, `processed`, or `skipped`.

The frontend shows found files first and switches to processed files during organisation. Set `completed` once results are ready so it can open the review page immediately. Return a readable error on failed scans and warnings for skipped files or unavailable sources so the rest of the scan can continue where possible.

## Review and export

Each finding has a stable `findingId` and the `fileId` and filename it came from.

| Finding | Fields the review page needs |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `calendar_event` | `title`, `start` and `end` (ISO 8601 date-times or null), `timeZone`, `description`, `location` (or null), `participants` (a list), and `needsTimingReview`. |
| `organised_note` | Plain-text `body`, three `suggestedTitles`, and an empty compatibility `suggestedTags` list. The frontend lets the user pick a title or type their own. |

Results return `{ scanId, findings }`, with a `type` field on each finding. Poll progress until `completed` before requesting results. The results endpoint returns HTTP 409 for other statuses. The save endpoint accepts `{ title }` and returns `{ path }`.

File previews include `folder` and `modifiedAt` (an ISO 8601 source modification timestamp). Findings include a `sources` array with each contributing `fileId`, filename, app ID, folder and modification timestamp. The original top-level `fileId` and filename remain available for existing clients.


Client-side date coverage supports independent optional inner and outer ranges. At least one contributing source must match the inner range when set. Each other source must match the outer range when set. With only an outer range, every source must match it. The ranges can overlap or be disjoint, and their boundaries are inclusive. Date-field selection uses source modification dates, scheduled event dates, or scheduled dates with modification-date fallback for notes. Matching a finding preserves its complete source list.

The frontend can build `.ics` and `.txt` downloads from these results. Saving plain text directly to the configured folder needs a local write operation. `POST /scans/{scanId}/notes/{findingId}/save` can accept the chosen `title` and return the saved path. Resolve the configured folder on the host, keep the file inside it, and avoid overwriting an existing note. Report unwritable destinations so the UI can show the error and still offer a download.
# Automatic relationships between notes

After extracting individual findings, a second local LLM pass compares organised notes and their retained `sourceEvidence` passages across source files. The model proposes direct relationships and supplies an explanation plus a verbatim supporting passage from each note. An independent LLM review of each proposed pair must confirm the connection before it is accepted. The backend accepts only known finding IDs, different source files and matching evidence. It applies no keyword, folder or date heuristics to decide relatedness. All candidate text blocks are compared, so larger scans may take longer.

Connected findings automatically appear as a single calendar event or organised note with `relationshipDetected: true`, `relationshipReasons`, `memberFindingIds` and complete `sources`. Component notes are retained in saved records with `relatedFindingIds`, and are represented by the related finding in the review list to avoid duplicates. The resulting body states the useful information gathered; duplicates contribute no extra transcript. Original file text is available through the source viewer. Source date filters operate on the full source set.

`GET /scans/{scanId}/results` additionally returns `relationships`, each containing `leftId`, `rightId`, `reason`, `leftEvidence` and `rightEvidence`. Decisions are cached in the local history SQLite database by model and candidate content; unchanged candidate sets reuse them. Both positive and empty successful decisions are cached. Related groups, original members and evidence are held in temporary SQLite records until completion, without modifying source documents. `GET /related-notes` returns these saved records as `{ "notes": [{ "note": {}, "members": [], "relationships": [] }] }` until completion clears those records. Library context comes from user-owned files, and exports use plain text.

If relationship detection fails, a scan warning explains that grouping was unavailable and individual findings remain reviewable. The manual combine endpoint has been removed. Review operates on findings with three decisions: pending, confirmed and rejected.

## Review decisions

Review shows one finding at a time, with Confirm and Reject actions. After the final decision it opens the all-findings table, which is also reachable from the review header. Table rows show a left-aligned title and a right-aligned three-button decision toggle. Status and search filters are drafts until Apply; editing a decision does not remove a row from the current view. Apply saves all drafted decisions atomically, then reapplies filters. Failed saves retain draft choices and the current rows.

`POST /scans/{scanId}/decisions` accepts `{ "decisions": { "finding-id": "pending" } }`, where values are `pending`, `confirmed` or `rejected`, and returns the complete current decision map. All supplied IDs are validated before writing. Decisions are saved in the local SQLite database by scan and finding. Results expose `decision` on each review finding, defaulting to `pending`. Confirm/Reject saves immediately; table changes are saved only on Apply.

## Calendar timing and confirmed exports

Calendar findings show date/time in a corner tag, without redundant type or decision labels in the review card. An unknown event date remains `start: null` and appears as **Date unknown**, including in the confirmed-findings menu. If an explicit event date exists but its time is unknown, the time may default to midnight on that known date and is labelled as assumed. Source dates are never presented as event dates. Location is styled separately from the main description.

In the overview, pressing a finding title exports it; `/review/confirmed` also lists saved confirmed findings. The single-finding Confirm/Reject view has no export actions. Saving an unconfirmed or rejected note through the API returns 409.

Only during calendar export, an undated event uses midnight on the original source file's **creation** date, in the event time zone, as its required DTSTART. The UI event date remains unknown. The exported SUMMARY is prefixed `[Date unknown]`, DESCRIPTION explains the placeholder, and `X-MOLLUSC-DATE-UNKNOWN:TRUE` is included. An unknown end/duration is omitted, not invented. Known event timestamps are preserved.

Source metadata includes optional `createdAt`. `GET /scans/{scanId}/files/{fileId}/metadata` returns the creation timestamp if the backend can read it. On Docker mounts without birth-time metadata, the browser asks the local helper's matching POST endpoint, which reads native creation metadata after resolving the scanned file ID. Linux inode change time and modification time are not treated as creation time. If true creation metadata cannot be obtained, the export reports that it is unavailable rather than substituting a different timestamp.


### Consolidated findings and source text

Review findings are concise information statements. Evidence-linked calendar events and notes may consolidate into a calendar event retaining the original timing. Duplicate restatements produce one item; there is no concatenated “Related notes” transcript. New facts require source evidence. Original members and all contributing source IDs remain internal for filtering and audit.

`GET /scans/{scanId}/files/{fileId}/text` returns `{ "text": "..." }` for a registered file, preserving the extracted original text. Unknown IDs return 404. The frontend requests this only when the original-file icon is opened, in a modal with single-file navigation and an all-files scrolling mode. Source transcripts and relationship justifications are not part of the finding card or exported body.


### Broad discovery and app history

Default native roots include the user profile and ready mounted local fixed/removable drives. Explicit `MOLLUSC_DOCUMENT_ROOTS` is an isolation boundary. Root-level documents and arbitrary Work/Jobsearch subfolders are eligible; standard OS/application, game, media, dependency/cache folders, links and user exclusions are pruned. Missing/inaccessible locations do not stop other roots.

Word MRU and Windows Recent metadata supplement filesystem candidates, respecting selected apps, file types and exclusions. A recently opened older file can satisfy the scan's recent cutoff while retaining its original modification/creation timestamps. Progress file previews may include `discoverySource` and `lastUsedAt`. Windows Recent is generic file history, not Notepad-specific tab history. Docker uses a launcher-generated metadata snapshot and explicit read-only drive mounts; native Windows reads history per scan.

`MOLLUSC_DISCOVERY_WORKERS` controls bounded parallel I/O discovery (default 4, maximum 16). Workers do not mutate scan state or share SQLite connections. Inference remains sequential.


## Completion and library lifecycle (current behavior)

New exports are plain text. Related findings are concise statements backed by contributing sources, not concatenated originals. SQLite caches containing bodies are cleared with secure deletion after completion. Only hashes, decisions and directory preferences need permanent app state.

`ScanSettings.mode` is `scan` (default) or `collate`. `skipSeen` defaults true. Ordinary scans always exclude Mollusc directories, but retrieve up to eight relevant library context candidates for LLM relationship assessment. Context-only findings are hidden unless combined with a new scan finding. Collate scans only the library and bypasses repeat skipping. Optional finding `project` must be a short verbatim project phrase from its source; no extra model call is added.

`POST /scans/{scanId}/finish` accepts `{files: [{fileId, deleteOriginal, saveOriginal, allowAgain, blacklistFolder}]}` with exactly one choice per discovered file, after all findings are decided. It validates all choices and source hashes before writing confirmed findings and requested originals under `Documents/Mollusc/findingset-{datetime}`. Rejected findings are not written. Unread/skipped files cannot be removed or preserved. The returned tokenised completion plan is idempotent. Native mode performs exact-file Recycle Bin operations and commits directly. Docker mode preserves its read-only source-drive mounts and returns the plan to the local UI.

For Docker, the UI posts the token to native companion `POST /scans/{scanId}/cleanup`. The companion accepts only local UI origins and identifiers, fetches `/scans/{scanId}/completion-plan?token=...` from the backend, maps registered paths, verifies source and preservation hashes again, recycles selected originals, and posts `{token, removed: [fileId]}` to `/scans/{scanId}/finish/commit`. Commit verifies required originals are absent before recording processed hashes and directory exclusions. With no removals, the UI commits directly. No arbitrary client-supplied filesystem path is accepted by the cleanup endpoint.

Successful commit marks processed hashes as seen, except digests marked allowAgain (which are removed from history even if already skipped). Edits change the digest and are eligible automatically. If cleanup fails, the saved library files remain and originals that could not be recycled remain in place; retry reuses the same findingset. After preparation, saveOriginal cannot change and removal can only be disabled, while repeat/exclusion choices remain editable. The dashboard remains scan-locked until this completion succeeds.

Retention is 30 days for app-tracked, unchanged library files, checked at startup/hourly by the native backend or companion. Expired files are recycled, never permanently purged by Mollusc. Untracked/user-edited files are not expired. `.retention.json` stores relative paths, hashes and saved timestamps only. Collation output with a source-grounded project label is stored beneath that project folder, e.g. `Mollusc/RTB/findingset-{datetime}`.

Support filenames and extension/configuration trees are filtered before discovery previews. A 2 MiB byte cap and an extracted 1,500-word/12,000-character cap keep long documents out of inference; the latter is an approximate three-page limit.

Git repositories are excluded as whole trees when any ancestor contains a .git directory or file. Application history and explicit document roots do not bypass this exclusion. Repository checks are cached per discovery run.


### Initial relevance screening

Discovery feeds a bounded 32-item queue while the existing local LLM screens batches of at most eight `{fileId, title, opening}` records. Opening text is limited to 1,200 characters and read without full document extraction (Word uses a streaming XML prefix). CPU discovery and GPU screening overlap; full findings inference starts after screening and is not run concurrently on the GPU. Only an explicit, unique known-ID discard decision removes a candidate from processing; uncertain/missing/duplicate decisions keep it. A screening failure warns once and disables screening for the rest of that scan, retaining candidates for full analysis.

Progress previews with `status: filtered` and `skipReason` remain in `files` for audit and original-text access, but do not enter the check/organise pipeline, cannot be cleaned up as processed originals, and are not recorded as seen. `foundCount` excludes these rows; `filteredCount` counts them. The scan UI animates their tint/left slide/fade/collapse, including when completion arrives in the same poll. It briefly waits for the visual exit before opening results; reduced-motion users skip that wait. The Files found audit exposes AI filtered as a status and filter.


### Saved findings browser

Header navigation is Scan (`/`), Collate findings (`/collate-findings`) and View findings (`/findings`). `GET /library/findings` returns `{findings: [{id, title, type, project, folder, savedAt, digest, filename, excerpt}]}` from finding documents in the user-owned library, excluding hidden files, links and Originals/context trees. IDs are SHA-256 of the library-relative path, not arbitrary client paths. Existing plain-text findingsets are supported even without new metadata. Completion adds type/project/timing metadata to the existing retention index without duplicating document bodies.

`GET /library/findings/{id}` returns `{item, text, finding, sourceCreatedAt}` for reading and text/calendar exports without retaining the original scan in memory. `POST /library/findings/{id}/delete` accepts `{digest}` and verifies the current bytes before recycling the single finding. On Docker it returns a 409 directing the UI to the same route on the native companion; the companion requires a local UI Origin and independently resolves the ID within its native library. Archived originals are not deleted. Deleted-file index entries are removed by the existing retention maintenance, which already handles missing files.


### Question-led collation API

The primary Collate findings page no longer invokes a full-library scan. `POST /library/collations/search` accepts `{question}` (3–500 characters), performs local lexical retrieval across saved findings and archived context, and returns `{searchId, question, sources}`. Each of at most six source previews has `sourceId`, title/filename, kind, creation/saved dates, optional project and a matching excerpt. No LLM is called during retrieval. Older context is not excluded merely because the question mentions tomorrow/today. Unchanged text is cached only in memory, with 256 entries maximum.

`GET /library/collations/{searchId}/sources/{sourceId}` returns the retrieved text snapshot, scoped to that search. `POST /library/collations/{searchId}/answer` accepts `{sourceIds}` (one to six unique IDs from that search) and sends only those passages to Ollama. Results are `{facts, assumptions, omittedUnsupported}`; each claim has a statement and citations `{sourceId, quote}`. Known selected IDs and exact quotations are checked server-side. An assumption must cite two distinct files and is displayed as tentative, never as a confirmed agenda. This validates source anchoring; the human remains responsible for judging the model's interpretation.

Changed/deleted evidence returns 409 requiring retrieval again. Only one question uses the model at a time, and active scans block answer generation. `POST /library/collations/{searchId}/cancel` cancels a pending answer. Pending sessions persist for three days, with at most sixteen cached in memory. The staged decision API below saves accepted findings, and the review UI exports the generated note or calendar item.


### Staged collation lifecycle and three-day pending retention

Search now persists a pending collation and returns a complete entry: `{searchId, question, sources, selectedIds, canUndo, stage, answer, finding, sourceCreatedAt, createdAt, expiresAt}`. Stages are files, processing and review. `GET /library/collations/pending` lists only undecided entries; `GET /library/collations/{id}` resumes an entry. `POST /library/collations/{id}/selection` persists source IDs (an empty selection is allowed), and `/undo` restores the last exclusion. Exclusion affects only collation choices, never the source files.

The answer endpoint persists processing/review state and produces a reviewable note or a calendar finding preserving a single cited source event's existing timing. `POST /library/collations/{id}/decision` accepts confirmed/rejected. Confirmation saves one plain-text finding in a deterministic findingset path without copying sources; rejection saves nothing. Both remove the pending record and have idempotent decision receipts. The current review can still export after either decision.

Pending records persist in local SQLite, expire after three days, and are purged at startup, during history access and hourly. secure_delete is enabled for their removal. A restart recovers an interrupted processing entry as files. Closing or navigating away leaves a pending generation running; Stop explicitly cancels it. Only up to sixteen inactive/active sessions are cached in memory, while pending history remains available from disk. This supersedes the earlier 15-minute, transient-only session description. The 30-day user-library retention is unchanged.
