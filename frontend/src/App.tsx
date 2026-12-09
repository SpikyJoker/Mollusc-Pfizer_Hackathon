import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useScanWorkspace } from "./hooks/use-scan-workspace";
import WorkspaceNotices from "./components/workspace/workspace-notices";
import ScanSettings from "./components/workspace/scan-settings";
import CollateFindings from "./pages/collate-findings";
import SavedFindings from "./pages/saved-findings";
import WorkspaceHome from "./pages/workspace-home";
import ScanProgressPage from "./pages/scan-progress";
import NoFindingsPage from "./pages/no-findings";
import ScanFilesPage from "./pages/scan-files";
import ReviewFindings from "./pages/review-findings";
import ReviewFiles from "./pages/review-files";
import { useNavigate } from "react-router-dom";
import Header from "./components/header";
import { api } from "./api";
import { useEffect, useRef } from "react";

export default function App() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const scanning = pathname === "/scan";
  const reviewing = pathname.startsWith("/review");
  const workspace = useScanWorkspace();
  const { progress, findings, capabilities } = workspace;
  const libraryArea =
    pathname.startsWith("/collate-findings") ||
    pathname === "/findings" ||
    (pathname !== "/" && progress?.mode === "collate");
  const completed = progress?.status === "completed" && findings !== null;
  const lastScanPage = useRef({ scanId: progress?.scanId, path: "/scan" });
  useEffect(() => {
    if (lastScanPage.current.scanId !== progress?.scanId) {
      lastScanPage.current = { scanId: progress?.scanId, path: "/scan" };
    }
    if (
      pathname === "/scan" ||
      pathname.startsWith("/review") ||
      pathname === "/scan-files" ||
      pathname === "/no-findings"
    ) {
      lastScanPage.current.path = pathname + search;
    }
  }, [progress?.scanId, pathname, search]);
  const rememberedPage =
    lastScanPage.current.scanId === progress?.scanId
      ? lastScanPage.current.path
      : "/scan";
  const resumeScanPath = workspace.active
    ? "/scan"
    : workspace.needsReview
      ? rememberedPage === "/scan"
        ? findings?.length
          ? "/review"
          : "/no-findings"
        : rememberedPage
      : "/";
  return (
    <div
      className={
        (libraryArea ? "library-workspace " : "") +
        (scanning
          ? "scan-workspace"
          : reviewing
            ? "review-workspace"
            : "page-workspace")
      }
    >
      <Header
        scanPath={
          pathname.startsWith("/collate-findings") || pathname === "/findings"
            ? resumeScanPath
            : "/"
        }
        area={
          pathname === "/findings"
            ? "findings"
            : libraryArea
              ? "library"
              : "scan"
        }
      />
      <div className="max-h-[20dvh] shrink-0 overflow-y-auto">
        <WorkspaceNotices
          feedback={workspace.feedback}
          error={workspace.error}
          capabilities={capabilities}
          progress={progress}
          onReconnect={workspace.reconnect}
        />
      </div>
      <Routes>
        <Route path="/findings" element={<SavedFindings />} />
        <Route
          path="/mollusc-findings"
          element={<Navigate to="/collate-findings" replace />}
        />
        <Route
          path="/"
          element={
            <WorkspaceHome
              active={workspace.active}
              needsReview={workspace.needsReview}
              hasScan={!!progress}
              canScan={workspace.canScan}
              starting={workspace.starting}
              connecting={!capabilities}
              onStart={() => void workspace.startScan()}
              settingsPanel={
                <ScanSettings
                  settings={workspace.settings}
                  capabilities={capabilities}
                  availableApps={workspace.availableApps}
                  updateSetting={workspace.updateSetting}
                />
              }
            />
          }
        />
        <Route
          path="/collate-findings/*"
          element={
            <CollateFindings
              active={workspace.active}
              needsReview={workspace.needsReview}
              canCollate={workspace.canCollate}
              connecting={!capabilities}
            />
          }
        />
        <Route
          path="/scan"
          element={
            progress ? (
              <ScanProgressPage
                progress={progress}
                onCancel={workspace.cancelScan}
                cancelling={workspace.cancelling}
              />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route
          path="/no-findings"
          element={
            completed && progress ? (
              findings.length ? (
                <Navigate to="/review" replace />
              ) : (
                <NoFindingsPage
                  foundCount={progress.foundCount}
                  filteredCount={progress.filteredCount}
                  ignoredCount={progress.ignoredCount}
                  onFinish={
                    progress.files.every(
                      (file) =>
                        file.status === "skipped" || file.status === "filtered",
                    )
                      ? async () => {
                          await api.finish(
                            progress.scanId,
                            progress.files.map((file) => ({
                              fileId: file.fileId,
                              deleteOriginal: false,
                              saveOriginal: false,
                              allowAgain: false,
                              blacklistFolder: false,
                            })),
                          );
                          workspace.finishReview();
                          navigate("/");
                        }
                      : undefined
                  }
                  homePath={
                    progress.mode === "collate" ? "/collate-findings" : "/"
                  }
                />
              )
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route
          path="/scan-files"
          element={
            completed && progress ? (
              <ScanFilesPage
                progress={progress}
                hasFindings={findings.length > 0}
              />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route
          path="/review/files"
          element={
            completed && progress ? (
              <ReviewFiles
                progress={progress}
                findings={findings || []}
                onComplete={() => {
                  workspace.finishReview();
                  navigate(
                    progress.mode === "collate" ? "/collate-findings" : "/",
                  );
                }}
              />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route
          path="/review/*"
          element={
            findings?.length && progress ? (
              <ReviewFindings
                key={progress.scanId}
                findings={findings}
                progress={progress}
                destination={workspace.destination}
                onDecisions={workspace.updateDecisions}
                onComplete={() => navigate("/review/files")}
              />
            ) : (
              <Navigate to={findings !== null ? "/no-findings" : "/"} replace />
            )
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}
