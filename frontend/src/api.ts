import type { Settings } from "./workspace";

export type AppId = Settings["apps"][number];
export interface Capabilities {
  platform: "windows" | "mac" | "other";
  apps: { id: AppId; available: boolean }[];
  fileTypes: Settings["fileTypes"];
  documentLocations?: { path: string; available: boolean }[];
  warnings?: string[];
  exportRoot?: string | null;
}
export interface ScanProgress {
  mode?: "scan" | "collate";
  scanId: string;
  status: "queued" | "running" | "completed" | "cancelled" | "failed";
  stage: "discover" | "check" | "organise" | "prepare_review" | null;
  stagePercent: number | null;
  foundCount: number;
  filteredCount?: number;
  ignoredCount?: number;
  processedCount: number;
  files: {
    fileId: string;
    filename: string;
    appId: AppId;
    excerpt: string | null;
    status: string;
    skipReason?: string;
    folder?: string;
    modifiedAt?: string;
    createdAt?: string | null;
    canReveal?: boolean;
    discoverySource?: string;
    lastUsedAt?: string | null;
  }[];
  warnings: string[];
  error: string | null;
}
export interface SourceFile {
  fileId: string;
  filename: string;
  appId?: AppId;
  folder?: string;
  modifiedAt?: string;
  createdAt?: string | null;
  eventDates?: string[];
}
interface FindingSource {
  collated?: boolean;
  decision?: Decision;
  sourceEvidence?: string;
  findingId: string;
  fileId: string;
  filename: string;
  sources?: SourceFile[];
  combined?: boolean;
  memberFindingIds?: string[];
  relatedFindingIds?: string[];
  relationshipDetected?: boolean;
  relationshipReasons?: string[];
}
export interface CalendarEvent extends FindingSource {
  type: "calendar_event";
  title: string;
  start: string | null;
  end: string | null;
  timeZone: string;
  description: string;
  location: string | null;
  participants: string[];
  needsTimingReview: boolean;
  timingAssumed?: boolean;
  dateSource?: "event" | "source" | "unknown";
}
export interface OrganisedNote extends FindingSource {
  type: "organised_note";
  body: string;
  suggestedTitles: string[];
  suggestedTags: string[];
}
export type Finding = CalendarEvent | OrganisedNote;
export interface FileChoice {
  fileId: string;
  deleteOriginal: boolean;
  allowAgain: boolean;
  saveOriginal: boolean;
  blacklistFolder: boolean;
}
export type Decision = "pending" | "confirmed" | "rejected";

export interface SavedFindingItem {
  id: string;
  title: string;
  type: Finding["type"] | "collated_finding";
  project: string | null;
  folder: string;
  savedAt: string | null;
  digest: string;
  filename: string;
  excerpt: string;
}
export interface SavedFindingDetail {
  item: SavedFindingItem;
  text: string;
  finding: Finding;
  sourceCreatedAt: string | null;
}

export interface CollationSource {
  sourceId: string;
  title: string;
  filename: string;
  kind: "finding" | "context";
  createdAt: string | null;
  savedAt: string | null;
  project: string | null;
  excerpt: string;
}
export interface CollationSearch {
  searchId: string;
  question: string;
  sources: CollationSource[];
}
export interface CollationClaim {
  statement: string;
  citations: { sourceId: string; quote: string }[];
}
export interface CollationAnswer {
  facts: CollationClaim[];
  assumptions: CollationClaim[];
  omittedUnsupported: boolean;
}

export interface PendingCollation {
  searchId: string;
  question: string;
  stage: "files" | "processing" | "review";
  createdAt: string;
  expiresAt: string;
}
export interface CollationEntry extends CollationSearch, PendingCollation {
  selectedIds: string[];
  canUndo: boolean;
  answer: CollationAnswer | null;
  finding: Finding | null;
  sourceCreatedAt: string | null;
}

const baseUrl = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8177"
).replace(/\/$/, "");

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(baseUrl + path, init);
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError")
      throw error;
    throw new Error(
      "Cannot reach the local backend. Check that it is running and try again.",
    );
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(
      typeof body?.detail === "string"
        ? body.detail
        : "The backend could not complete this request.",
    );
  }
  return response.json();
}
const post = (body?: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: body === undefined ? undefined : JSON.stringify(body),
});
export const api = {
  deletePendingCollation: (id: string) =>
    request<{ deleted: boolean }>(`/library/collations/${id}/delete`, post()),
  pendingCollations: (signal?: AbortSignal) =>
    request<{ collations: PendingCollation[] }>("/library/collations/pending", {
      signal,
    }),
  collation: (id: string, signal?: AbortSignal) =>
    request<CollationEntry>(`/library/collations/${id}`, { signal }),
  selectCollationSources: (id: string, sourceIds: string[]) =>
    request<CollationEntry>(
      `/library/collations/${id}/selection`,
      post({ sourceIds }),
    ),
  undoCollationSource: (id: string) =>
    request<CollationEntry>(`/library/collations/${id}/undo`, post()),
  decideCollation: (id: string, decision: "confirmed" | "rejected") =>
    request<{ decision: "confirmed" | "rejected"; path: string | null }>(
      `/library/collations/${id}/decision`,
      post({ decision }),
    ),
  searchCollation: (question: string, signal?: AbortSignal) =>
    request<CollationEntry>("/library/collations/search", {
      ...post({ question }),
      signal,
    }),
  answerCollation: (id: string, sourceIds: string[], signal?: AbortSignal) =>
    request<CollationAnswer>(`/library/collations/${id}/answer`, {
      ...post({ sourceIds }),
      signal,
    }),
  cancelCollation: (id: string) =>
    request(`/library/collations/${id}/cancel`, post()),
  collationSource: (id: string, sourceId: string, signal?: AbortSignal) =>
    request<{ text: string; filename: string }>(
      `/library/collations/${id}/sources/${sourceId}`,
      { signal },
    ),
  savedFindings: (signal?: AbortSignal) =>
    request<{ findings: SavedFindingItem[] }>("/library/findings", { signal }),
  savedFinding: (id: string, signal?: AbortSignal) =>
    request<SavedFindingDetail>(`/library/findings/${id}`, { signal }),
  deleteSavedFinding: async (id: string, digest: string) => {
    const path = `/library/findings/${id}/delete`;
    let response = await fetch(baseUrl + path, post({ digest }));
    const body = await response.json().catch(() => null);
    if (
      response.status === 409 &&
      body?.detail === "Use the local file helper to recycle a saved finding."
    ) {
      try {
        response = await fetch(
          "http://127.0.0.1:8178" + path,
          post({ digest }),
        );
      } catch {
        throw new Error(
          "Start .\\start-file-manager.ps1 to move this finding to the Recycle Bin.",
        );
      }
      if (!response.ok) {
        const error = await response.json().catch(() => null);
        throw new Error(error?.detail || "Could not recycle this finding.");
      }
    } else if (!response.ok)
      throw new Error(body?.detail || "Could not delete this finding.");
  },
  finish: async (id: string, files: FileChoice[], onPrepared?: () => void) => {
    const plan = await request<{
      token: string;
      finished: boolean;
      actions: { deleteOriginal: boolean; path: string | null }[];
    }>(`/scans/${id}/finish`, post({ files }));
    onPrepared?.();
    if (plan.finished) return;
    if (!plan.actions.some((item) => item.deleteOriginal && item.path)) {
      await request(
        `/scans/${id}/finish/commit`,
        post({ token: plan.token, removed: [] }),
      );
      return;
    }
    let response: Response;
    try {
      response = await fetch(
        `http://127.0.0.1:8178/scans/${id}/cleanup`,
        post({ token: plan.token }),
      );
    } catch {
      throw new Error(
        "Findings and preserved originals were saved. Start .\\start-file-manager.ps1 and retry to finish source cleanup.",
      );
    }
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw new Error(
        body?.detail ||
          "Source cleanup could not finish. Retry with the local file-manager helper running.",
      );
    }
  },
  sourceText: (scanId: string, fileId: string, signal?: AbortSignal) =>
    request<{ text: string }>(
      `/scans/${encodeURIComponent(scanId)}/files/${encodeURIComponent(fileId)}/text`,
      { signal },
    ),
  createdAt: async (scanId: string, fileId: string) => {
    const path = `/scans/${encodeURIComponent(scanId)}/files/${encodeURIComponent(fileId)}/metadata`;
    const metadata = await request<{ createdAt: string | null }>(path);
    if (metadata.createdAt) return metadata.createdAt;
    try {
      const response = await fetch("http://127.0.0.1:8178" + path, post());
      if (!response.ok) throw new Error("metadata unavailable");
      const hostMetadata = await response.json();
      if (hostMetadata.createdAt) return hostMetadata.createdAt as string;
    } catch {
      /* Creation dates on Docker mounts require the native helper. */
    }
    throw new Error(
      "The source creation date is unavailable. Start the local file-manager helper to export this undated event.",
    );
  },
  reveal: async (scanId: string, fileId: string) => {
    const path = `/scans/${encodeURIComponent(scanId)}/files/${encodeURIComponent(fileId)}/reveal`;
    let response = await fetch(baseUrl + path, post());
    if (response.status === 409) {
      try {
        response = await fetch("http://127.0.0.1:8178" + path, post());
      } catch {
        throw new Error(
          "Start the file-manager helper with .\\start-file-manager.ps1, then try again.",
        );
      }
    }
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw new Error(
        body?.detail || "Could not show this file in its folder.",
      );
    }
  },
  decide: (id: string, decisions: Record<string, Decision>) =>
    request<{ decisions: Record<string, Decision> }>(
      `/scans/${id}/decisions`,
      post({ decisions }),
    ),
  capabilities: (signal?: AbortSignal) =>
    request<Capabilities>("/scan-capabilities", { signal }),
  start: (settings: Settings & { mode?: "scan" | "collate" }) =>
    request<{ scanId: string }>("/scans", post(settings)),
  progress: (id: string, signal?: AbortSignal) =>
    request<ScanProgress>(`/scans/${id}`, { signal }),
  cancel: (id: string) => request<ScanProgress>(`/scans/${id}/cancel`, post()),
  results: (id: string, signal?: AbortSignal) =>
    request<{ scanId: string; findings: Finding[] }>(`/scans/${id}/results`, {
      signal,
    }),
  save: (id: string, findingId: string, title: string) =>
    request<{ path: string }>(
      `/scans/${id}/notes/${findingId}/save`,
      post({ title }),
    ),
};
