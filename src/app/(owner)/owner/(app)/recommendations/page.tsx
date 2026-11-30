import { Suspense } from "react";
import { getRecommendationReport } from "@/modules/reports/service";
import { asJson, ownerSessionOrLogin } from "../../session";
import {
  type RecommendationData,
  RecommendationScreen,
} from "./recommendation-screen";

// O-11 Rekomendasi (P3-04, FR-RC-08, FR-RC-09; Figma 22:1500).
export default function OwnerRecommendationsPage() {
  return (
    <Suspense fallback={null}>
      <Recommendations />
    </Suspense>
  );
}

async function Recommendations() {
  const session = await ownerSessionOrLogin();
  // Same JSON shape as GET /api/owner/recommendations.
  const report = await getRecommendationReport(session, { period: "7d" });
  return <RecommendationScreen initial={asJson<RecommendationData>(report)} />;
}
