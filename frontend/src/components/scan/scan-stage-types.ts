import type { ScanProgress } from "../../api";
export interface ScanStageProps {
  progress: ScanProgress;
  onCancel: () => void;
  cancelling: boolean;
}
