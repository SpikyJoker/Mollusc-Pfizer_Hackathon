import DiscoverStage from "./stages/discover-stage";
import CheckStage from "./stages/check-stage";
import OrganiseStage from "./stages/organise-stage";
import PrepareReviewStage from "./stages/prepare-review-stage";
export const scanStages = [
  {
    id: "discover",
    Component: DiscoverStage,
    title: "Find readable files",
    detail: "Finding readable files and checking their titles and opening text for relevance.",
  },
  {
    id: "check",
    Component: CheckStage,
    title: "Check files",
    detail: "Checking the files found and applying your scan settings.",
  },
  {
    id: "organise",
    Component: OrganiseStage,
    title: "Organise findings",
    detail: "Pulling together notes, meetings and next steps.",
  },
  {
    id: "prepare_review",
    Component: PrepareReviewStage,
    title: "Prepare your review",
    detail: "Finding relationships between notes and preparing your review.",
  },
] as const;
