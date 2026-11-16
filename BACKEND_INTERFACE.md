# Mollusc backend interface

Contract for the local FastAPI scan service. See the README for starting the service on the host.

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
- Hash file contents or extracted note text. When `skipSeen` is enabled, skip content successfully processed in earlier scans. A cancelled or failed extraction can be retried, and edited content has a new hash.
- Stage readable content in a per-scan temporary directory, run extraction and inference locally, and clean up the directory on completion, cancellation or failure.

### Progress response

<<<<<<< HEAD
Capabilities return `{ platform, apps: [{ id, available }], fileTypes }`. The progress response uses `files` for previews and includes `scanId`, `warnings` (a list of messages), and `error` (a message or null). The cancellation route returns HTTP 202 with the latest progress snapshot.

=======

> > > > > > > develop/frontend
> > > > > > > Return `status` as `queued`, `running`, `completed`, `cancelled`, or `failed`. While running, return `stage` as `discover`, `check`, `organise`, or `prepare_review`, in that order. Return `stagePercent` (0–100, or null if unknown) for the active progress segment, along with `foundCount`, `processedCount`, and a list of file previews. Each preview has a stable `fileId`, `filename`, `appId`, a short `excerpt` when available, and a status such as `found`, `processed`, or `skipped`.

The frontend shows found files first and switches to processed files during organisation. Set `completed` once results are ready so it can open the review page immediately. Return a readable error on failed scans and warnings for skipped files or unavailable sources so the rest of the scan can continue where possible.

## Review and export

Each finding has a stable `findingId` and the `fileId` and filename it came from.

<<<<<<< HEAD
| Finding | Fields the review page needs |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `calendar_event` | `title`, `start` and `end` (ISO 8601 date-times or null), `timeZone`, `description`, `location` (or null), `participants` (a list), and `needsTimingReview`. |
| `organised_note` | Markdown `body`, three `suggestedTitles`, and a list of `suggestedTags`. The frontend lets the user pick a title or type their own. |

# Results return `{ scanId, findings }`, with a `type` field on each finding. Poll progress until `completed` before requesting results. The results endpoint returns HTTP 409 for other statuses. The save endpoint accepts `{ title }` and returns `{ path }`.

| Finding          | Fields the review page needs                                                                                                                                               |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `calendar_event` | Title, start date/time, end date/time when known, time zone, and a description. Include location or participants when found. Flag missing timing for review before export. |
| `organised_note` | Note body or summary, three suggested titles, and suggested tags. The frontend lets the user pick a title or type their own.                                               |

> > > > > > > develop/frontend

The frontend can build the `.ics` and `.md` downloads from these results. Saving Markdown directly to the configured folder needs a local write operation. `POST /scans/{scanId}/notes/{findingId}/save` can accept the chosen `title` and return the saved path. Resolve the configured folder on the host, keep the file inside it, and avoid overwriting an existing note. Report unwritable destinations so the UI can show the error and still offer a download.
