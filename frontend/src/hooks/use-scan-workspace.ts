import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  api,
  type Capabilities,
  type Decision,
  type Finding,
  type ScanProgress,
} from "../api";
import {
  loadSettings,
  scanApps,
  settingsKey,
  type Settings,
} from "../workspace";

export function useScanWorkspace() {
  const [settings, setSettings] = useState(loadSettings);
  const { pathname } = useLocation();
  const currentPath = useRef(pathname);
  currentPath.current = pathname;
  const navigate = useNavigate();
  const [progress, setProgress] = useState<ScanProgress | null>(null);
  const [reviewFinished, setReviewFinished] = useState(false);
  const [findings, setFindings] = useState<Finding[] | null>(null);
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);
  const [connectionAttempt, setConnectionAttempt] = useState(0);
  const [starting, setStarting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState("");
  const startingRef = useRef(false);
  const filteredSeen = useRef(new Set<string>());
  const filteringVisibleUntil = useRef(0);
  const [destination, setDestination] = useState("");
  const [feedback, setFeedback] = useState("");
  const active =
    starting || (!!progress && ["queued", "running"].includes(progress.status));
  const needsReview = progress?.status === "completed" && !reviewFinished;
  const availableApps = scanApps.filter((app) =>
    capabilities?.apps.some((connector) => connector.id === app.id),
  );
  const canCollate = !!capabilities && !active && !needsReview;
  const canScan =
    !!capabilities &&
    !active &&
    !needsReview &&
    settings.apps.some((id) =>
      capabilities.apps.some((app) => app.id === id && app.available),
    ) &&
    settings.fileTypes.some((id) => capabilities.fileTypes.includes(id));
  useEffect(() => {
    try {
      localStorage.setItem(
        settingsKey,
        JSON.stringify({ ...settings, hashHistoryVersion: 2 }),
      );
    } catch {
      // Settings remain available for the current session.
    }
  }, [settings]);
  useEffect(() => {
    document.getElementById("page-content")?.focus();
  }, [pathname]);
  useEffect(() => {
    const controller = new AbortController();
    api
      .capabilities(controller.signal)
      .then(setCapabilities)
      .catch((reason) => {
        if (!controller.signal.aborted) setError(reason.message);
      });
    return () => controller.abort();
  }, [connectionAttempt]);
  const scanId = progress?.scanId;
  const scanStatus = progress?.status;
  useEffect(() => {
    if (
      !scanId ||
      !["queued", "running", "completed"].includes(scanStatus ?? "") ||
      findings !== null
    )
      return;
    const controller = new AbortController();
    let timer: number;
    async function poll() {
      try {
        const next = await api.progress(scanId!, controller.signal);
        if (controller.signal.aborted) return;
        setProgress(next);
        const newlyFiltered = next.files.filter(
          (file) =>
            file.status === "filtered" &&
            !filteredSeen.current.has(file.fileId),
        );
        for (const file of newlyFiltered) filteredSeen.current.add(file.fileId);
        if (newlyFiltered.length)
          filteringVisibleUntil.current =
            Date.now() +
            (window.matchMedia("(prefers-reduced-motion: reduce)").matches
              ? 0
              : 1250);
        setError("");
        if (next.status === "completed") {
          const delay = filteringVisibleUntil.current - Date.now();
          if (delay > 0) {
            timer = window.setTimeout(poll, delay);
            return;
          }
          const results = await api.results(scanId!, controller.signal);
          if (controller.signal.aborted) return;
          setFindings(results.findings);
          if (currentPath.current === "/scan") {
            navigate(results.findings.length ? "/review" : "/no-findings", {
              replace: true,
            });
          }
        } else if (next.status === "cancelled") {
          setCancelling(false);
          setFeedback("Scan cancelled.");
          navigate(next.mode === "collate" ? "/collate-findings" : "/", {
            replace: true,
          });
        } else if (next.status === "failed") {
          setCancelling(false);
          setError(next.error || "The scan failed.");
        } else {
          timer = window.setTimeout(poll, 500);
        }
      } catch (reason) {
        if (!controller.signal.aborted) {
          setError(
            reason instanceof Error
              ? reason.message
              : "Could not check the scan.",
          );
          timer = window.setTimeout(poll, 2000);
        }
      }
    }
    void poll();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [scanId, scanStatus, findings, navigate]);
  function updateSetting<Key extends keyof Settings>(
    key: Key,
    value: Settings[Key],
  ) {
    setSettings((previous) => ({ ...previous, [key]: value }));
  }
  async function startScan(mode: "scan" | "collate" = "scan") {
    if (
      startingRef.current ||
      !(mode === "collate" ? canCollate : canScan) ||
      !capabilities
    )
      return;
    startingRef.current = true;
    setStarting(true);
    setError("");
    try {
      const settingsForScan = {
        mode,
        ...settings,
        apps:
          mode === "collate"
            ? (["word", "notepad"] as Settings["apps"])
            : settings.apps.filter((id) =>
                capabilities.apps.some((app) => app.id === id && app.available),
              ),
        fileTypes:
          mode === "collate"
            ? capabilities.fileTypes
            : settings.fileTypes.filter((id) =>
                capabilities.fileTypes.includes(id),
              ),
      };
      const { scanId } = await api.start(settingsForScan);
      setProgress({
        scanId,
        mode,
        status: "queued",
        stage: null,
        stagePercent: null,
        foundCount: 0,
        processedCount: 0,
        files: [],
        warnings: [],
        error: null,
      });
      filteredSeen.current = new Set();
      filteringVisibleUntil.current = 0;
      setDestination(settings.folder.trim());
      setFeedback("");
      setReviewFinished(false);
      setFindings(null);
      navigate("/scan");
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not start the scan.",
      );
    } finally {
      startingRef.current = false;
      setStarting(false);
    }
  }
  async function cancelScan() {
    if (!progress || cancelling) return;
    setCancelling(true);
    try {
      const next = await api.cancel(progress.scanId);
      setProgress(next);
      if (next.status === "cancelled") {
        navigate(next.mode === "collate" ? "/collate-findings" : "/", {
          replace: true,
        });
        setFeedback("Scan cancelled.");
        setCancelling(false);
      }
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not cancel the scan.",
      );
      setCancelling(false);
    }
  }
  function reconnect() {
    setError("");
    setConnectionAttempt((value) => value + 1);
  }
  function updateDecisions(decisions: Record<string, Decision>) {
    setReviewFinished(false);
    setFindings(
      (previous) =>
        previous?.map((finding) => ({
          ...finding,
          decision:
            decisions[finding.findingId] ?? finding.decision ?? "pending",
        })) ?? null,
    );
  }
  return {
    settings,
    progress,
    findings,
    capabilities,
    starting,
    cancelling,
    destination,
    feedback,
    error,
    active,
    needsReview,
    availableApps,
    canScan,
    canCollate,
    updateSetting,
    startScan,
    cancelScan,
    reconnect,
    updateDecisions,
    finishReview: () => setReviewFinished(true),
  };
}
