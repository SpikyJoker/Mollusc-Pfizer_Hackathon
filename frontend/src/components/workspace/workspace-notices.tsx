import { Typography } from "../ui/typography";
import { Button } from "../ui/button";
import type { Capabilities, ScanProgress } from "../../api";
export default function WorkspaceNotices({
  feedback,
  error,
  capabilities,
  progress,
  onReconnect,
}: {
  feedback: string;
  error: string;
  capabilities: Capabilities | null;
  progress: ScanProgress | null;
  onReconnect: () => void;
}) {
  return (
    <>
      {feedback && (
        <Typography
          variant="h5"
          role="status"
          className="mx-auto w-full max-w-6xl px-4 py-3"
        >
          {feedback}
        </Typography>
      )}
      {error && (
        <div className="mx-auto w-full max-w-6xl px-4 py-3" role="alert">
          <Typography variant="h5">{error}</Typography>
          {!capabilities && (
            <Button variant="outline" onClick={onReconnect}>
              Reconnect
            </Button>
          )}
        </div>
      )}
      {capabilities?.warnings?.map((warning) => (
        <Typography
          variant="h5"
          key={warning}
          className="mx-auto w-full max-w-6xl px-4 py-3"
          role="alert"
        >
          {warning}
        </Typography>
      ))}
      {progress?.warnings.length ? (
        <details className="mx-auto w-full max-w-6xl px-4 py-2">
          <Typography variant="h4" asChild>
            <summary>Scan warnings ({progress.warnings.length})</summary>
          </Typography>
          <Typography variant="ul">
            {progress.warnings.map((warning, index) => (
              <Typography key={index} variant="p" asChild>
                <li>{warning}</li>
              </Typography>
            ))}
          </Typography>
        </details>
      ) : null}
    </>
  );
}
