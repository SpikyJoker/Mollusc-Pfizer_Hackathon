import ScanStageFiles from "../scan-stage-files";
import type { ScanStageProps } from "../scan-stage-types";
export default function CheckStage(props: ScanStageProps) {
  return <ScanStageFiles {...props} />;
}
